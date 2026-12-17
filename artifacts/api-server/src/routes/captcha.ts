import { createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { Router, type IRouter } from "express";
import {
  CreateCaptchaChallengeResponse,
  VerifyCaptchaChallengeBody,
  VerifyCaptchaChallengeResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();
const cookieNamePrefix = "loofy_captcha_";
const cookiePath = "/api/auth/captcha";
const codeAlphabet = "0123456789";
const challengeLifetimeMs = 5 * 60 * 1000;
const digitSegments: Record<string, string[]> = {
  "0": ["a", "b", "c", "d", "e", "f"],
  "1": ["b", "c"],
  "2": ["a", "b", "g", "e", "d"],
  "3": ["a", "b", "g", "c", "d"],
  "4": ["f", "g", "b", "c"],
  "5": ["a", "f", "g", "c", "d"],
  "6": ["a", "f", "g", "e", "c", "d"],
  "7": ["a", "b", "c"],
  "8": ["a", "b", "c", "d", "e", "f", "g"],
  "9": ["a", "b", "c", "d", "f", "g"],
};

type CaptchaPayload = {
  answer: string;
  challengeId: string;
  expiresAt: number;
  nonce: string;
};

function getSecret(): string | null {
  return process.env.SESSION_SECRET || null;
}

function isSecureRequest(req: Parameters<Parameters<typeof router.post>[1]>[0]): boolean {
  return process.env.NODE_ENV === "production" || req.get("x-forwarded-proto") === "https";
}

function signPayload(payload: string, secret: string): string {
  return createHmac("sha256", secret).update(payload).digest("base64url");
}

function constantTimeEqual(left: string, right: string): boolean {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);
  return leftBuffer.length === rightBuffer.length && timingSafeEqual(leftBuffer, rightBuffer);
}

function cookieNameFor(challengeId: string): string {
  return `${cookieNamePrefix}${challengeId}`;
}

function createToken(answer: string, challengeId: string, secret: string): string {
  const payload: CaptchaPayload = {
    answer,
    challengeId,
    expiresAt: Date.now() + challengeLifetimeMs,
    nonce: randomBytes(12).toString("hex"),
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${encoded}.${signPayload(encoded, secret)}`;
}

function readToken(token: unknown, challengeId: string, secret: string): CaptchaPayload | null {
  if (typeof token !== "string") return null;
  const [encoded, signature, extra] = token.split(".");
  if (!encoded || !signature || extra !== undefined) return null;

  const expectedSignature = signPayload(encoded, secret);
  if (!constantTimeEqual(signature, expectedSignature)) return null;

  try {
    const payload = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as Partial<CaptchaPayload>;
    if (
      typeof payload.answer !== "string" ||
      payload.challengeId !== challengeId ||
      typeof payload.expiresAt !== "number" ||
      typeof payload.nonce !== "string" ||
      payload.expiresAt <= Date.now()
    ) {
      return null;
    }
    return payload as CaptchaPayload;
  } catch {
    return null;
  }
}

function generateCode(): string {
  return Array.from({ length: 5 }, () => codeAlphabet[randomInt(codeAlphabet.length)]).join("");
}

function createGlyphPath(character: string): string {
  const segmentRects: Record<string, [number, number, number, number]> = {
    a: [5, 2, 15, 4],
    b: [19, 5, 4, 13],
    c: [19, 21, 4, 13],
    d: [5, 34, 15, 4],
    e: [2, 21, 4, 13],
    f: [2, 5, 4, 13],
    g: [5, 18, 15, 4],
  };
  return digitSegments[character]
    .map((segment) => {
      const [x, y, width, height] = segmentRects[segment];
      return `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="1.5"/>`;
    })
    .join("");
}

function renderChallengeSvg(answer: string): string {
  const letters = [...answer].map((character, index) => {
    const x = 6 + index * 28;
    const y = 7 + randomInt(-1, 2);
    const rotation = randomInt(-2, 3);
    const color = ["#f4d164", "#f0eee7", "#ee7771", "#83e2c2"][randomInt(4)];
    return `<g fill="${color}" transform="translate(${x} ${y}) rotate(${rotation} 12.5 19)">${createGlyphPath(character)}</g>`;
  }).join("");
  const lines = Array.from({ length: 4 }, () => {
    const x1 = randomInt(0, 150);
    const y1 = randomInt(0, 54);
    const x2 = randomInt(0, 150);
    const y2 = randomInt(0, 54);
    const color = ["#39413f", "#353b3d", "#403b35"][randomInt(3)];
    return `<path d="M${x1} ${y1}L${x2} ${y2}" stroke="${color}" stroke-width="1" opacity=".7"/>`;
  }).join("");
  const dots = Array.from({ length: 14 }, () => {
    const x = randomInt(0, 150);
    const y = randomInt(0, 54);
    return `<circle cx="${x}" cy="${y}" r="1" fill="#6c7471" opacity=".45"/>`;
  }).join("");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="150" height="54" viewBox="0 0 150 54"><rect width="150" height="54" rx="4" fill="#151719"/>${lines}${dots}${letters}</svg>`;
}

router.post("/auth/captcha/challenge", (req, res): void => {
  const secret = getSecret();
  if (!secret) {
    req.log.error("CAPTCHA signing secret is not configured");
    res.status(503).json({ error: "Verification is temporarily unavailable." });
    return;
  }

  const answer = generateCode();
  const challengeId = randomBytes(12).toString("hex");
  const secure = isSecureRequest(req);
  res.cookie(cookieNameFor(challengeId), createToken(answer, challengeId, secret), {
    httpOnly: true,
    secure,
    sameSite: "strict",
    path: cookiePath,
    maxAge: challengeLifetimeMs,
  });
  res.set("Cache-Control", "no-store, max-age=0");
  res.json(CreateCaptchaChallengeResponse.parse({ imageSvg: renderChallengeSvg(answer), challengeId }));
});

router.post("/auth/captcha/verify", (req, res): void => {
  const parsed = VerifyCaptchaChallengeBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Enter the characters shown in the image." });
    return;
  }

  const secret = getSecret();
  const secure = isSecureRequest(req);
  const challengeId = parsed.data.challengeId;
  const payload = secret
    ? readToken(req.cookies?.[cookieNameFor(challengeId)], challengeId, secret)
    : null;
  const submitted = parsed.data.code.trim().toUpperCase();
  const valid = Boolean(payload && constantTimeEqual(submitted, payload.answer));

  if (!valid) {
    res.status(400).json({ error: "That code is incorrect or expired." });
    return;
  }

  res.clearCookie(cookieNameFor(challengeId), {
    httpOnly: true,
    secure,
    sameSite: "strict",
    path: cookiePath,
  });
  res.set("Cache-Control", "no-store, max-age=0");
  res.json(VerifyCaptchaChallengeResponse.parse({ valid: true }));
});

export default router;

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
const codeAlphabet = "23456789ABCDEFGH";
const challengeLifetimeMs = 5 * 60 * 1000;
const glyphs: Record<string, string[]> = {
  "2": ["01110", "10001", "00001", "00010", "00100", "01000", "11111"],
  "3": ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  "5": ["11111", "10000", "10000", "11110", "00001", "00001", "11110"],
  "6": ["01110", "10000", "10000", "11110", "10001", "10001", "01110"],
  "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  "9": ["01110", "10001", "10001", "01111", "00001", "00001", "01110"],
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  C: ["01111", "10000", "10000", "10000", "10000", "10000", "01111"],
  D: ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  G: ["01111", "10000", "10000", "10111", "10001", "10001", "01111"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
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
  const bitmap = glyphs[character];
  const pixels: string[] = [];
  bitmap.forEach((row, y) => {
    [...row].forEach((pixel, x) => {
      if (pixel === "1") {
        const left = x * 4;
        const top = y * 4;
        pixels.push(`M${left} ${top}h3.2v3.2H${left}z`);
      }
    });
  });
  return pixels.join("");
}

function renderChallengeSvg(answer: string): string {
  const letters = [...answer].map((character, index) => {
    const x = 12 + index * 26 + randomInt(-2, 3);
    const y = 12 + randomInt(-3, 4);
    const rotation = randomInt(-17, 18);
    const color = ["#f4d164", "#f0eee7", "#ee7771", "#83e2c2"][randomInt(4)];
    return `<path d="${createGlyphPath(character)}" fill="${color}" transform="translate(${x} ${y}) rotate(${rotation} 10 14)"/>`;
  }).join("");
  const lines = Array.from({ length: 9 }, () => {
    const x1 = randomInt(0, 150);
    const y1 = randomInt(0, 54);
    const x2 = randomInt(0, 150);
    const y2 = randomInt(0, 54);
    const color = ["#39413f", "#353b3d", "#403b35"][randomInt(3)];
    return `<path d="M${x1} ${y1}L${x2} ${y2}" stroke="${color}" stroke-width="1" opacity=".7"/>`;
  }).join("");
  const dots = Array.from({ length: 30 }, () => {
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

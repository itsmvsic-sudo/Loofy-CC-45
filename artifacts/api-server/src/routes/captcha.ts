import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
  randomInt,
  timingSafeEqual,
} from "node:crypto";
import { Router, type IRouter } from "express";
import {
  CreateCaptchaChallengeResponse,
  VerifyCaptchaChallengeBody,
  VerifyCaptchaChallengeResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();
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

function deriveEncryptionKey(secret: string): Buffer {
  return createHash("sha256").update(secret).digest();
}

function constantTimeEqual(left: string, right: string): boolean {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);
  return leftBuffer.length === rightBuffer.length && timingSafeEqual(leftBuffer, rightBuffer);
}

function createToken(answer: string, challengeId: string, secret: string): string {
  const payload: CaptchaPayload = {
    answer,
    challengeId,
    expiresAt: Date.now() + challengeLifetimeMs,
    nonce: randomBytes(12).toString("hex"),
  };
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", deriveEncryptionKey(secret), iv);
  const ciphertext = Buffer.concat([
    cipher.update(JSON.stringify(payload), "utf8"),
    cipher.final(),
  ]);
  return [
    "v1",
    iv.toString("base64url"),
    cipher.getAuthTag().toString("base64url"),
    ciphertext.toString("base64url"),
  ].join(".");
}

function readToken(token: unknown, challengeId: string, secret: string): CaptchaPayload | null {
  if (typeof token !== "string") return null;
  try {
    const [version, ivValue, tagValue, ciphertextValue, extra] = token.split(".");
    if (version !== "v1" || !ivValue || !tagValue || !ciphertextValue || extra !== undefined) return null;
    const decipher = createDecipheriv(
      "aes-256-gcm",
      deriveEncryptionKey(secret),
      Buffer.from(ivValue, "base64url"),
    );
    decipher.setAuthTag(Buffer.from(tagValue, "base64url"));
    const plaintext = Buffer.concat([
      decipher.update(Buffer.from(ciphertextValue, "base64url")),
      decipher.final(),
    ]).toString("utf8");
    const payload = JSON.parse(plaintext) as Partial<CaptchaPayload>;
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
  const verificationToken = createToken(answer, challengeId, secret);
  res.set("Cache-Control", "no-store, max-age=0");
  res.json(CreateCaptchaChallengeResponse.parse({
    imageSvg: renderChallengeSvg(answer),
    challengeId,
    verificationToken,
  }));
});

router.post("/auth/captcha/verify", (req, res): void => {
  const parsed = VerifyCaptchaChallengeBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Enter the characters shown in the image." });
    return;
  }

  const secret = getSecret();
  const challengeId = parsed.data.challengeId;
  const payload = secret
    ? readToken(parsed.data.verificationToken, challengeId, secret)
    : null;
  const submitted = parsed.data.code.trim();
  const valid = Boolean(payload && constantTimeEqual(submitted, payload.answer));

  if (!valid) {
    req.log.warn(
      {
        signedChallengeValid: Boolean(payload),
        submittedLength: submitted.length,
      },
      "CAPTCHA verification rejected",
    );
    res.status(400).json({ error: "That code is incorrect or expired. Try a new code." });
    return;
  }

  res.set("Cache-Control", "no-store, max-age=0");
  res.json(VerifyCaptchaChallengeResponse.parse({ valid: true }));
});

export default router;

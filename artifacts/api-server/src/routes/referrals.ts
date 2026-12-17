import { randomBytes } from "node:crypto";
import { Router, type IRouter } from "express";
import { getAuth } from "@clerk/express";
import { eq } from "drizzle-orm";
import {
  db,
  referralCodesTable,
  referralsTable,
  referralRewardsTable,
} from "@workspace/db";

const router: IRouter = Router();

export const REFERRAL_MIN_DEPOSIT_USD = 100;
export const REFERRAL_REWARD_RATE = 0.05;

function generateReferralCode(): string {
  return randomBytes(4).toString("hex").toUpperCase();
}

async function getOrCreateReferralCode(userId: string): Promise<string> {
  const [existing] = await db
    .select()
    .from(referralCodesTable)
    .where(eq(referralCodesTable.userId, userId))
    .limit(1);

  if (existing) return existing.code;

  for (let attempt = 0; attempt < 5; attempt++) {
    const code = generateReferralCode();
    try {
      const [inserted] = await db
        .insert(referralCodesTable)
        .values({ userId, code })
        .returning();
      return inserted.code;
    } catch (err: unknown) {
      const pgCode = (err as { code?: string })?.code;
      if (pgCode === "23505") {
        const [raced] = await db
          .select()
          .from(referralCodesTable)
          .where(eq(referralCodesTable.userId, userId))
          .limit(1);
        if (raced) return raced.code;
        if (attempt < 4) continue;
      }
      throw err;
    }
  }

  throw new Error("Could not generate a unique referral code.");
}

export async function creditReferralRewardIfEligible(
  referredUserId: string,
  depositKey: string,
  depositAmountUsd: number,
): Promise<void> {
  if (!Number.isFinite(depositAmountUsd) || depositAmountUsd < REFERRAL_MIN_DEPOSIT_USD) {
    return;
  }

  const [referral] = await db
    .select()
    .from(referralsTable)
    .where(eq(referralsTable.referredUserId, referredUserId))
    .limit(1);

  if (!referral || referral.referrerUserId === referredUserId) return;

  const rewardAmountUsd = Math.round(depositAmountUsd * REFERRAL_REWARD_RATE * 100) / 100;
  if (rewardAmountUsd <= 0) return;

  await db
    .insert(referralRewardsTable)
    .values({
      referrerUserId: referral.referrerUserId,
      referredUserId,
      depositKey,
      depositAmountUsd: depositAmountUsd.toFixed(2),
      rewardAmountUsd: rewardAmountUsd.toFixed(2),
    })
    .onConflictDoNothing({ target: referralRewardsTable.depositKey });
}

router.get("/referrals/me", async (req, res): Promise<void> => {
  const { userId } = getAuth(req);
  if (!userId) {
    res.status(401).json({ error: "Authentication required." });
    return;
  }

  try {
    const [code, referrals, rewards] = await Promise.all([
      getOrCreateReferralCode(userId),
      db.select().from(referralsTable).where(eq(referralsTable.referrerUserId, userId)),
      db.select().from(referralRewardsTable).where(eq(referralRewardsTable.referrerUserId, userId)),
    ]);

    const paidUserIds = new Set(rewards.map((r) => r.referredUserId));
    const totalReferrals = referrals.length;
    const paidReferrals = referrals.filter((r) => paidUserIds.has(r.referredUserId)).length;
    const pendingReferrals = Math.max(0, totalReferrals - paidReferrals);
    const totalRewardsUsd =
      Math.round(rewards.reduce((sum, r) => sum + Number(r.rewardAmountUsd), 0) * 100) / 100;
    const totalDepositsUsd =
      Math.round(rewards.reduce((sum, r) => sum + Number(r.depositAmountUsd), 0) * 100) / 100;

    res.set("Cache-Control", "no-store, max-age=0");
    res.json({
      code,
      rewardRatePercent: REFERRAL_REWARD_RATE * 100,
      minDepositUsd: REFERRAL_MIN_DEPOSIT_USD,
      stats: {
        totalReferrals,
        paidReferrals,
        pendingReferrals,
        totalRewardsUsd,
        totalDepositsUsd,
      },
    });
  } catch (err) {
    req.log.error({ err }, "Failed to load referral data");
    res.status(500).json({ error: "Failed to load referral data." });
  }
});

router.post("/referrals/claim", async (req, res): Promise<void> => {
  const { userId } = getAuth(req);
  if (!userId) {
    res.status(401).json({ error: "Authentication required." });
    return;
  }

  const body = (req.body ?? {}) as Record<string, unknown>;
  const code = typeof body.code === "string" ? body.code.trim().toUpperCase() : "";
  if (!code || code.length > 32) {
    res.status(400).json({ error: "Invalid referral code." });
    return;
  }

  try {
    const [existingAttribution] = await db
      .select()
      .from(referralsTable)
      .where(eq(referralsTable.referredUserId, userId))
      .limit(1);

    if (existingAttribution) {
      res.json({ claimed: false, reason: "already_referred" });
      return;
    }

    const [owner] = await db
      .select()
      .from(referralCodesTable)
      .where(eq(referralCodesTable.code, code))
      .limit(1);

    if (!owner) {
      res.status(404).json({ error: "Referral code not found." });
      return;
    }

    if (owner.userId === userId) {
      res.json({ claimed: false, reason: "self_referral" });
      return;
    }

    await db
      .insert(referralsTable)
      .values({
        referrerUserId: owner.userId,
        referredUserId: userId,
        code: owner.code,
      })
      .onConflictDoNothing({ target: referralsTable.referredUserId });

    res.status(201).json({ claimed: true });
  } catch (err) {
    req.log.error({ err }, "Failed to claim referral code");
    res.status(500).json({ error: "Failed to claim referral." });
  }
});

export default router;

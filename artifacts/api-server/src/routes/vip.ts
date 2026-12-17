import { Router, type IRouter } from "express";
import { getAuth } from "@clerk/express";
import { and, desc, eq, gte, inArray, lt, sql } from "drizzle-orm";
import {
  db,
  depositsTable,
  manualDepositRequestsTable,
  vipClaimsTable,
  vipDailyPoolsTable,
} from "@workspace/db";

const router: IRouter = Router();

const NORMAL_POOL_THRESHOLD_USD = 100;
const VIP_THRESHOLD_USD = 500;

function getUtcPeriods(now = new Date()) {
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth();
  const date = now.getUTCDate();

  const utcDay = now.toISOString().slice(0, 10);
  const nextDay = new Date(Date.UTC(year, month, date + 1, 0, 0, 0, 0));
  const nextResetUtc = `${nextDay.toISOString().slice(0, 10)} 00:00:00 UTC`;

  const monthStart = new Date(Date.UTC(year, month, 1, 0, 0, 0, 0));
  const monthEnd = new Date(Date.UTC(year, month + 1, 1, 0, 0, 0, 0));

  const dayOfWeek = now.getUTCDay();
  const daysSinceMonday = (dayOfWeek + 6) % 7;
  const weekStart = new Date(Date.UTC(year, month, date - daysSinceMonday, 0, 0, 0, 0));
  const weekEnd = new Date(weekStart.getTime() + 7 * 24 * 60 * 60 * 1000);

  return { utcDay, nextResetUtc, monthStart, monthEnd, weekStart, weekEnd };
}

async function computeVipStatus(userId: string) {
  const { utcDay, nextResetUtc, monthStart, monthEnd, weekStart, weekEnd } = getUtcPeriods();

  const [monthCrypto, monthManual, weekCrypto, weekManual, todayPools, userClaims] =
    await Promise.all([
      db
        .select({ amount: depositsTable.priceAmount })
        .from(depositsTable)
        .where(
          and(
            eq(depositsTable.userId, userId),
            inArray(depositsTable.status, ["finished", "confirmed"]),
            gte(depositsTable.createdAt, monthStart),
            lt(depositsTable.createdAt, monthEnd),
          ),
        ),
      db
        .select({ amount: manualDepositRequestsTable.amountUsd })
        .from(manualDepositRequestsTable)
        .where(
          and(
            eq(manualDepositRequestsTable.userId, userId),
            inArray(manualDepositRequestsTable.status, ["completed"]),
            gte(manualDepositRequestsTable.createdAt, monthStart),
            lt(manualDepositRequestsTable.createdAt, monthEnd),
          ),
        ),
      db
        .select({ amount: depositsTable.priceAmount })
        .from(depositsTable)
        .where(
          and(
            eq(depositsTable.userId, userId),
            inArray(depositsTable.status, ["finished", "confirmed"]),
            gte(depositsTable.createdAt, weekStart),
            lt(depositsTable.createdAt, weekEnd),
          ),
        ),
      db
        .select({ amount: manualDepositRequestsTable.amountUsd })
        .from(manualDepositRequestsTable)
        .where(
          and(
            eq(manualDepositRequestsTable.userId, userId),
            inArray(manualDepositRequestsTable.status, ["completed"]),
            gte(manualDepositRequestsTable.createdAt, weekStart),
            lt(manualDepositRequestsTable.createdAt, weekEnd),
          ),
        ),
      db
        .select()
        .from(vipDailyPoolsTable)
        .where(eq(vipDailyPoolsTable.utcDay, utcDay))
        .limit(1),
      db
        .select()
        .from(vipClaimsTable)
        .where(eq(vipClaimsTable.userId, userId))
        .orderBy(desc(vipClaimsTable.createdAt))
        .limit(25),
    ]);

  const paidMonthUsd =
    Math.round(
      ([...monthCrypto, ...monthManual].reduce((sum, r) => sum + Number(r.amount), 0)) * 100,
    ) / 100;

  const paidWeekUsd =
    Math.round(
      ([...weekCrypto, ...weekManual].reduce((sum, r) => sum + Number(r.amount), 0)) * 100,
    ) / 100;

  const isVip = paidMonthUsd >= VIP_THRESHOLD_USD;
  const isNormalUnlocked = paidMonthUsd >= NORMAL_POOL_THRESHOLD_USD;
  const dailyAllowance = isVip ? 3 : isNormalUnlocked ? 1 : 0;

  const claimedToday = userClaims
    .filter((c) => c.utcDay === utcDay)
    .reduce((sum, c) => sum + c.quantity, 0);
  const remainingToday = Math.max(0, dailyAllowance - claimedToday);

  const pool = todayPools[0] ?? null;

  return {
    utcDay,
    nextResetUtc,
    isVip,
    isNormalUnlocked,
    vipThresholdUsd: VIP_THRESHOLD_USD,
    normalThresholdUsd: NORMAL_POOL_THRESHOLD_USD,
    paidMonthUsd,
    paidWeekUsd,
    dailyAllowance,
    claimedToday,
    remainingToday,
    poolAllocated: pool ? pool.totalAllocated : null,
    poolRemaining: pool ? pool.remaining : null,
    claims: userClaims.map((c) => ({
      id: c.id,
      utcDay: c.utcDay,
      quantity: c.quantity,
      tier: c.tier,
      createdAt: c.createdAt.toISOString(),
    })),
  };
}

router.get("/vip/status", async (req, res): Promise<void> => {
  const { userId } = getAuth(req);
  if (!userId) {
    res.status(401).json({ error: "Authentication required." });
    return;
  }

  try {
    const status = await computeVipStatus(userId);
    res.set("Cache-Control", "no-store, max-age=0");
    res.json(status);
  } catch (err) {
    req.log.error({ err }, "Failed to load VIP status");
    res.status(500).json({ error: "Failed to load VIP status." });
  }
});

router.post("/vip/claim", async (req, res): Promise<void> => {
  const { userId } = getAuth(req);
  if (!userId) {
    res.status(401).json({ error: "Authentication required." });
    return;
  }

  const body = (req.body ?? {}) as Record<string, unknown>;
  const quantity = Math.floor(Number(body.quantity));
  if (!Number.isFinite(quantity) || quantity < 1 || quantity > 50) {
    res.status(400).json({ error: "Enter a valid claim quantity." });
    return;
  }

  try {
    const status = await computeVipStatus(userId);
    if (!status.isVip && !status.isNormalUnlocked) {
      res.status(403).json({
        error: `Need VIP ($${VIP_THRESHOLD_USD}+ PAID deposits this month) or $${NORMAL_POOL_THRESHOLD_USD}+ for the normal daily pool.`,
      });
      return;
    }

    if (quantity > status.remainingToday) {
      res.status(400).json({
        error: `You only have ${status.remainingToday} remaining daily allowance today.`,
      });
      return;
    }

    if (status.poolRemaining === null || status.poolRemaining < quantity) {
      res.status(409).json({
        error: "No daily reward pool is available to claim right now.",
      });
      return;
    }

    const [updatedPool] = await db
      .update(vipDailyPoolsTable)
      .set({
        remaining: sql`${vipDailyPoolsTable.remaining} - ${quantity}`,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(vipDailyPoolsTable.utcDay, status.utcDay),
          gte(vipDailyPoolsTable.remaining, quantity),
        ),
      )
      .returning();

    if (!updatedPool) {
      res.status(409).json({ error: "Today's daily pool is exhausted." });
      return;
    }

    await db.insert(vipClaimsTable).values({
      userId,
      utcDay: status.utcDay,
      quantity,
      tier: status.isVip ? "vip" : "normal",
    });

    const nextStatus = await computeVipStatus(userId);
    res.status(201).json(nextStatus);
  } catch (err) {
    req.log.error({ err }, "Failed to claim VIP daily rewards");
    res.status(500).json({ error: "Failed to process claim." });
  }
});

export default router;

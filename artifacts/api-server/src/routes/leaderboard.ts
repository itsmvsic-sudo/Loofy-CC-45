import { Router, type IRouter } from "express";
import { clerkClient, getAuth } from "@clerk/express";
import { and, gte, inArray, lt } from "drizzle-orm";
import { db, depositsTable, manualDepositRequestsTable } from "@workspace/db";

const router: IRouter = Router();

const TIERS = [
  { label: "1st · free credits / day", value: 12 },
  { label: "2nd · free credits / day", value: 10 },
  { label: "3rd · free credits / day", value: 8 },
  { label: "4–10 · free credits / day", value: 5 },
  { label: "Other VIP · free credits / day", value: 3 },
  { label: "Normal · free credits / day", value: 1 },
];

function getUtcWeekBounds(now = new Date()): { weekStart: Date; weekEnd: Date } {
  const day = now.getUTCDay(); // 0 = Sun, 1 = Mon, ...
  const daysSinceMonday = (day + 6) % 7;
  const weekStart = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - daysSinceMonday, 0, 0, 0, 0),
  );
  const weekEnd = new Date(weekStart.getTime() + 7 * 24 * 60 * 60 * 1000);
  return { weekStart, weekEnd };
}

function formatUtcDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function maskEmail(email: string | null | undefined): string {
  if (!email || !email.includes("@")) return "***";
  const [local, domain] = email.split("@");
  if (!local || !domain) return "***";
  const visible = local.slice(0, Math.min(3, local.length));
  return `${visible}***@${domain}`;
}

function dailyCreditsForRank(rank: number): number {
  if (rank === 1) return 12;
  if (rank === 2) return 10;
  if (rank === 3) return 8;
  if (rank <= 10) return 5;
  return 1;
}

router.get("/leaderboard", async (req, res): Promise<void> => {
  const { userId } = getAuth(req);
  if (!userId) {
    res.status(401).json({ error: "Authentication required." });
    return;
  }

  try {
    const { weekStart, weekEnd } = getUtcWeekBounds();

    const [cryptoRows, manualRows] = await Promise.all([
      db
        .select({
          userId: depositsTable.userId,
          amount: depositsTable.priceAmount,
        })
        .from(depositsTable)
        .where(
          and(
            inArray(depositsTable.status, ["finished", "confirmed"]),
            gte(depositsTable.createdAt, weekStart),
            lt(depositsTable.createdAt, weekEnd),
          ),
        ),
      db
        .select({
          userId: manualDepositRequestsTable.userId,
          amount: manualDepositRequestsTable.amountUsd,
        })
        .from(manualDepositRequestsTable)
        .where(
          and(
            inArray(manualDepositRequestsTable.status, ["completed"]),
            gte(manualDepositRequestsTable.createdAt, weekStart),
            lt(manualDepositRequestsTable.createdAt, weekEnd),
          ),
        ),
    ]);

    const totalsByUser = new Map<string, number>();
    for (const row of cryptoRows) {
      totalsByUser.set(row.userId, (totalsByUser.get(row.userId) ?? 0) + Number(row.amount));
    }
    for (const row of manualRows) {
      totalsByUser.set(row.userId, (totalsByUser.get(row.userId) ?? 0) + Number(row.amount));
    }

    const sorted = [...totalsByUser.entries()]
      .filter(([, total]) => total > 0)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10);

    const maskedByUser = new Map<string, { maskedUser: string; isVip: boolean }>();
    if (sorted.length > 0) {
      try {
        const usersResp = await clerkClient.users.getUserList({
          userId: sorted.map(([uid]) => uid),
          limit: 10,
        });
        for (const u of usersResp.data) {
          const primary =
            u.emailAddresses.find((e) => e.id === u.primaryEmailAddressId)?.emailAddress ??
            u.emailAddresses[0]?.emailAddress;
          const isVip = Boolean((u.publicMetadata as Record<string, unknown> | undefined)?.vip);
          maskedByUser.set(u.id, { maskedUser: maskEmail(primary), isVip });
        }
      } catch (clerkErr) {
        req.log.warn({ err: clerkErr }, "Could not resolve Clerk emails for leaderboard");
      }
    }

    const entries = sorted.map(([uid, total], idx) => {
      const rank = idx + 1;
      const meta = maskedByUser.get(uid);
      return {
        rank,
        user: meta?.maskedUser ?? "***",
        weeklyDepositsUsd: Math.round(total * 100) / 100,
        dailyCredits: dailyCreditsForRank(rank),
        isVip: meta?.isVip ?? false,
        isCurrentUser: uid === userId,
      };
    });

    res.set("Cache-Control", "no-store, max-age=0");
    res.json({
      weekStart: formatUtcDate(weekStart),
      weekEnd: formatUtcDate(weekEnd),
      tiers: TIERS,
      entries,
    });
  } catch (err) {
    req.log.error({ err }, "Failed to load weekly leaderboard");
    res.status(500).json({ error: "Failed to load leaderboard." });
  }
});

export default router;

import { Router, type IRouter } from "express";
import { getAuth } from "@clerk/express";
import { and, eq, gt, isNull, or } from "drizzle-orm";
import { db, redeemCodesTable } from "@workspace/db";

const router: IRouter = Router();

router.post("/redeem", async (req, res): Promise<void> => {
  const { userId } = getAuth(req);
  if (!userId) {
    res.status(401).json({ error: "Authentication required." });
    return;
  }

  const body = (req.body ?? {}) as Record<string, unknown>;
  const rawCode = typeof body.code === "string" ? body.code.trim().toUpperCase() : "";

  if (!rawCode || rawCode.length > 64) {
    res.status(400).json({ error: "Enter a valid redeem code." });
    return;
  }

  try {
    const now = new Date();
    const [redeemed] = await db
      .update(redeemCodesTable)
      .set({
        redeemedBy: userId,
        redeemedAt: now,
      })
      .where(
        and(
          eq(redeemCodesTable.code, rawCode),
          isNull(redeemCodesTable.redeemedBy),
          or(isNull(redeemCodesTable.expiresAt), gt(redeemCodesTable.expiresAt, now)),
        ),
      )
      .returning();

    if (redeemed) {
      res.json({
        redeemed: true,
        code: redeemed.code,
        amountUsd: Number(redeemed.amountUsd),
      });
      return;
    }

    const [existing] = await db
      .select()
      .from(redeemCodesTable)
      .where(eq(redeemCodesTable.code, rawCode))
      .limit(1);

    if (!existing) {
      res.status(404).json({ error: "Invalid redeem code." });
      return;
    }

    if (existing.redeemedBy) {
      res.status(409).json({ error: "This code has already been redeemed." });
      return;
    }

    res.status(410).json({ error: "This code has expired." });
  } catch (err) {
    req.log.error({ err }, "Failed to redeem code");
    res.status(500).json({ error: "Unable to redeem code right now." });
  }
});

export default router;

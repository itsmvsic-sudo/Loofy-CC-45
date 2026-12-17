import { Router, type IRouter } from "express";
import { getAuth } from "@clerk/express";
import { and, desc, eq } from "drizzle-orm";
import { accountDeletionRequestsTable, db } from "@workspace/db";

const router: IRouter = Router();

router.get("/account/deletion-request", async (req, res): Promise<void> => {
  const { userId } = getAuth(req);
  if (!userId) {
    res.status(401).json({ error: "Authentication required." });
    return;
  }

  try {
    const [latest] = await db
      .select()
      .from(accountDeletionRequestsTable)
      .where(
        and(
          eq(accountDeletionRequestsTable.userId, userId),
          eq(accountDeletionRequestsTable.status, "pending"),
        ),
      )
      .orderBy(desc(accountDeletionRequestsTable.createdAt))
      .limit(1);

    res.set("Cache-Control", "no-store, max-age=0");
    res.json({
      request: latest
        ? {
            id: latest.id,
            status: latest.status,
            createdAt: latest.createdAt.toISOString(),
          }
        : null,
    });
  } catch (err) {
    req.log.error({ err }, "Failed to fetch deletion request");
    res.status(500).json({ error: "Failed to check deletion request status." });
  }
});

router.post("/account/deletion-request", async (req, res): Promise<void> => {
  const { userId } = getAuth(req);
  if (!userId) {
    res.status(401).json({ error: "Authentication required." });
    return;
  }

  try {
    const [existing] = await db
      .select()
      .from(accountDeletionRequestsTable)
      .where(
        and(
          eq(accountDeletionRequestsTable.userId, userId),
          eq(accountDeletionRequestsTable.status, "pending"),
        ),
      )
      .limit(1);

    if (existing) {
      res.status(200).json({
        request: {
          id: existing.id,
          status: existing.status,
          createdAt: existing.createdAt.toISOString(),
        },
      });
      return;
    }

    const [created] = await db
      .insert(accountDeletionRequestsTable)
      .values({ userId, status: "pending" })
      .returning();

    res.status(201).json({
      request: {
        id: created.id,
        status: created.status,
        createdAt: created.createdAt.toISOString(),
      },
    });
  } catch (err) {
    req.log.error({ err }, "Failed to create deletion request");
    res.status(500).json({ error: "Failed to submit account deletion request." });
  }
});

router.delete("/account/deletion-request", async (req, res): Promise<void> => {
  const { userId } = getAuth(req);
  if (!userId) {
    res.status(401).json({ error: "Authentication required." });
    return;
  }

  try {
    await db
      .update(accountDeletionRequestsTable)
      .set({ status: "cancelled", updatedAt: new Date() })
      .where(
        and(
          eq(accountDeletionRequestsTable.userId, userId),
          eq(accountDeletionRequestsTable.status, "pending"),
        ),
      );

    res.json({ cancelled: true });
  } catch (err) {
    req.log.error({ err }, "Failed to cancel deletion request");
    res.status(500).json({ error: "Failed to cancel deletion request." });
  }
});

export default router;

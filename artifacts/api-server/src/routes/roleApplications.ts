import { Router, type IRouter } from "express";
import { getAuth } from "@clerk/express";
import { and, desc, eq, inArray } from "drizzle-orm";
import { db, roleApplicationsTable, type RoleApplication } from "@workspace/db";

const router: IRouter = Router();

function serializeApp(row: RoleApplication) {
  return {
    id: row.id,
    role: row.role as "seller" | "reseller",
    message: row.message,
    status: row.status as "pending" | "approved" | "rejected",
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

router.get("/role-applications", async (req, res): Promise<void> => {
  const { userId } = getAuth(req);
  if (!userId) {
    res.status(401).json({ error: "Authentication required." });
    return;
  }

  try {
    const rows = await db
      .select()
      .from(roleApplicationsTable)
      .where(eq(roleApplicationsTable.userId, userId))
      .orderBy(desc(roleApplicationsTable.createdAt))
      .limit(50);

    const latestByRole = (role: "seller" | "reseller") => {
      const match = rows.find((r) => r.role === role);
      return match ? (match.status as "pending" | "approved" | "rejected") : "none";
    };

    res.set("Cache-Control", "no-store, max-age=0");
    res.json({
      sellerStatus: latestByRole("seller"),
      resellerStatus: latestByRole("reseller"),
      applications: rows.map(serializeApp),
    });
  } catch (err) {
    req.log.error({ err }, "Failed to load role applications");
    res.status(500).json({ error: "Failed to load applications." });
  }
});

router.post("/role-applications", async (req, res): Promise<void> => {
  const { userId } = getAuth(req);
  if (!userId) {
    res.status(401).json({ error: "Authentication required." });
    return;
  }

  const body = (req.body ?? {}) as Record<string, unknown>;
  const role = body.role === "seller" || body.role === "reseller" ? body.role : null;
  const message = typeof body.message === "string" ? body.message.trim().slice(0, 1000) : "";

  if (!role) {
    res.status(400).json({ error: "Choose Seller or Reseller." });
    return;
  }

  try {
    const existingActive = await db
      .select({ id: roleApplicationsTable.id, status: roleApplicationsTable.status })
      .from(roleApplicationsTable)
      .where(
        and(
          eq(roleApplicationsTable.userId, userId),
          eq(roleApplicationsTable.role, role),
          inArray(roleApplicationsTable.status, ["pending", "approved"]),
        ),
      )
      .limit(1);

    if (existingActive.length > 0) {
      const currentStatus = existingActive[0].status;
      res.status(409).json({
        error:
          currentStatus === "approved"
            ? `You are already an approved ${role}.`
            : `You already have a pending ${role} application.`,
      });
      return;
    }

    const [inserted] = await db
      .insert(roleApplicationsTable)
      .values({
        userId,
        role,
        message,
        status: "pending",
      })
      .returning();

    res.status(201).json({ application: serializeApp(inserted) });
  } catch (err) {
    req.log.error({ err, role }, "Failed to submit role application");
    res.status(500).json({ error: "Failed to submit application." });
  }
});

export default router;

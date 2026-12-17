import { randomBytes } from "node:crypto";
import { Router, type IRouter, type Response } from "express";
import { clerkClient, getAuth } from "@clerk/express";
import { and, asc, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { cardsCopy } from "../lib/cards-copy";
import {
  GetAdminManualDepositHistoryQueryParams,
  GetAdminManualDepositHistoryResponse,
} from "@workspace/api-zod";
import {
  cardBasesTable,
  cardInventoryTable,
  accountAnnouncementsTable,
  balanceAdjustmentsTable,
  db,
  giftCardOrdersTable,
  manualDepositRequestsTable,
  redeemCodesTable,
  siteSettingsTable,
  supportTicketMessagesTable,
  supportTicketsTable,
  roleApplicationsTable,
} from "@workspace/db";
import { getAccountBalance } from "../lib/account-balance";
import {
  PublishAnnouncementBody,
  PublishAnnouncementResponse,
  GetAccountAnnouncementsResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();
const MAX_BULK_CARDS = 1000;
const DEFAULT_MIN_DEPOSIT_USD = 15;
const MAX_MIN_DEPOSIT_USD = 10000;

type ActionBody = {
  action?: unknown;
  id?: unknown;
  status?: unknown;
  message?: unknown;
  name?: unknown;
  description?: unknown;
  serials?: unknown;
  base?: unknown;
  priceUsd?: unknown;
  cashapp?: unknown;
  chime?: unknown;
  applepay?: unknown;
  zelle?: unknown;
  minAmountUsd?: unknown;
  amountUsd?: unknown;
  count?: unknown;
  expiresInDays?: unknown;
  code?: unknown;
};

function asText(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function validAmount(value: unknown, max = 100000): number | null {
  const amount = Number(value);
  return Number.isFinite(amount) && amount > 0 && amount <= max
    ? Math.round(amount * 100) / 100
    : null;
}

function adminError(res: Response, status: number, error: string) {
  res.status(status).json({ error });
}

router.get("/account/announcements", async (req, res): Promise<void> => {
  const { userId } = getAuth(req);
  if (!userId) {
    res.status(401).json({ error: "Authentication required." });
    return;
  }

  try {
    const rows = await db
      .select()
      .from(accountAnnouncementsTable)
      .orderBy(desc(accountAnnouncementsTable.publishedAt), desc(accountAnnouncementsTable.id))
      .limit(100);
    res.set("Cache-Control", "private, no-store, max-age=0");
    res.json(GetAccountAnnouncementsResponse.parse(rows.map((row) => ({
      id: row.id,
      title: row.title,
      message: row.message,
      publishedAt: row.publishedAt,
    }))));
  } catch (err) {
    req.log.error({ err }, "Failed to load account announcements");
    res.status(500).json({ error: "Could not load announcements right now." });
  }
});

router.use("/admin", async (req, res, next): Promise<void> => {
  const { userId } = getAuth(req);
  if (!userId) {
    res.status(401).json({ error: "Authentication required." });
    return;
  }
  try {
    const user = await clerkClient.users.getUser(userId);
    const metadata = user.publicMetadata as Record<string, unknown>;
    if (metadata.role !== "admin" && metadata.admin !== true) {
      res.status(403).json({ error: "Admin access required. This account does not have the admin role." });
      return;
    }
    next();
  } catch (err) {
    req.log.error({ err, userId }, "Could not verify admin role");
    res.status(503).json({ error: "Could not verify admin access right now." });
  }
});

router.get("/admin/users", async (req, res): Promise<void> => {
  const rawPage = typeof req.query.page === "string" ? Number(req.query.page) : 1;
  const rawPageSize = typeof req.query.pageSize === "string" ? Number(req.query.pageSize) : 25;
  const query = typeof req.query.query === "string" ? req.query.query.trim() : "";
  if (!Number.isInteger(rawPage) || rawPage < 1 || !Number.isInteger(rawPageSize) || rawPageSize < 1 || rawPageSize > 50 || query.length > 100) {
    adminError(res, 400, "Provide a valid page, page size from 1 to 50, and search under 100 characters.");
    return;
  }

  try {
    const result = await clerkClient.users.getUserList({
      limit: rawPageSize,
      offset: (rawPage - 1) * rawPageSize,
      ...(query ? { query } : {}),
      orderBy: "-created_at",
    });
    res.set("Cache-Control", "private, no-store, max-age=0");
    res.json({
      users: result.data.map((user) => ({
        id: user.id,
        name: [user.firstName, user.lastName].filter(Boolean).join(" ") || "Unnamed user",
        email: user.primaryEmailAddress?.emailAddress ?? "",
        createdAt: new Date(user.createdAt).toISOString(),
        isAdmin: (user.publicMetadata as Record<string, unknown>).role === "admin" ||
          (user.publicMetadata as Record<string, unknown>).admin === true,
      })),
      page: rawPage,
      pageSize: rawPageSize,
      total: result.totalCount,
      totalPages: Math.ceil(result.totalCount / rawPageSize),
    });
  } catch (err) {
    req.log.error({ err }, "Failed to list admin users");
    res.status(503).json({ error: "Could not load users right now." });
  }
});

router.get("/admin/users/:userId", async (req, res): Promise<void> => {
  const userId = Array.isArray(req.params.userId) ? req.params.userId[0] : req.params.userId;
  if (!userId || userId.length > 128) {
    adminError(res, 400, "Invalid user ID.");
    return;
  }
  try {
    const [user, orders, adjustments] = await Promise.all([
      clerkClient.users.getUser(userId),
      db.select().from(giftCardOrdersTable)
        .where(eq(giftCardOrdersTable.userId, userId))
        .orderBy(desc(giftCardOrdersTable.createdAt))
        .limit(100),
      db.select().from(balanceAdjustmentsTable)
        .where(eq(balanceAdjustmentsTable.userId, userId))
        .orderBy(desc(balanceAdjustmentsTable.createdAt))
        .limit(50),
    ]);
    const metadata = user.publicMetadata as Record<string, unknown>;
    const balanceUsd = await getAccountBalance(userId);
    res.set("Cache-Control", "private, no-store, max-age=0");
    res.json({
      user: {
        id: user.id,
        name: [user.firstName, user.lastName].filter(Boolean).join(" ") || "Unnamed user",
        email: user.primaryEmailAddress?.emailAddress ?? "",
        createdAt: new Date(user.createdAt).toISOString(),
        lastSignInAt: user.lastSignInAt ? new Date(user.lastSignInAt).toISOString() : null,
        isAdmin: metadata.role === "admin" || metadata.admin === true,
        balanceUsd,
      },
      orders: orders.map((order) => ({
        id: order.id,
        orderCode: order.orderCode,
        cardName: cardsCopy(order.cardName),
        sku: order.sku,
        brand: order.brand,
        quantity: order.quantity,
        totalPriceUsd: Number(order.totalPriceUsd),
        status: order.status,
        createdAt: order.createdAt.toISOString(),
      })),
      adjustments: adjustments.map((adjustment) => ({
        id: adjustment.id,
        adminUserId: adjustment.adminUserId,
        direction: adjustment.direction,
        amountUsd: Number(adjustment.amountUsd),
        reason: adjustment.reason,
        balanceBeforeUsd: Number(adjustment.balanceBeforeUsd),
        balanceAfterUsd: Number(adjustment.balanceAfterUsd),
        createdAt: adjustment.createdAt.toISOString(),
      })),
    });
  } catch (err) {
    if (typeof err === "object" && err !== null && "status" in err && err.status === 404) {
      adminError(res, 404, "User not found.");
      return;
    }
    req.log.error({ err, userId }, "Failed to load admin user details");
    res.status(503).json({ error: "Could not load this user's account right now." });
  }
});

router.post("/admin/users/:userId/adjustments", async (req, res): Promise<void> => {
  const userId = Array.isArray(req.params.userId) ? req.params.userId[0] : req.params.userId;
  const body = (req.body ?? {}) as { direction?: unknown; amountUsd?: unknown; reason?: unknown };
  const direction = asText(body.direction);
  const rawAmountUsd = body.amountUsd;
  const amountUsd = typeof rawAmountUsd === "number" &&
    Number.isFinite(rawAmountUsd) &&
    rawAmountUsd > 0 &&
    rawAmountUsd <= 100000 &&
    Math.abs(rawAmountUsd * 100 - Math.round(rawAmountUsd * 100)) < 0.0000001
    ? Math.round(rawAmountUsd * 100) / 100
    : null;
  const reason = asText(body.reason);
  const adminUserId = getAuth(req).userId;
  if (!userId || userId.length > 128 || !adminUserId ||
      !["credit", "debit"].includes(direction) || amountUsd === null ||
      !reason || reason.length > 500) {
    adminError(res, 400, "Choose a credit or debit, enter a positive amount up to $100,000, and provide a reason under 500 characters.");
    return;
  }

  try {
    const adjustment = await db.transaction(async (tx) => {
      await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${`account-balance:${userId}`}, 0))`);
      const before = await getAccountBalance(userId, tx);
      if (direction === "debit" && amountUsd > before) return null;
      const after = Math.round((before + (direction === "credit" ? amountUsd : -amountUsd)) * 100) / 100;
      const [row] = await tx.insert(balanceAdjustmentsTable).values({
        userId,
        adminUserId,
        direction,
        amountUsd: amountUsd.toFixed(2),
        reason,
        balanceBeforeUsd: before.toFixed(2),
        balanceAfterUsd: after.toFixed(2),
      }).returning();
      return { row, balanceUsd: after };
    });
    if (!adjustment) {
      adminError(res, 409, "This debit exceeds the user's available balance.");
      return;
    }
    res.status(201).json({
      ok: true,
      message: `${direction === "credit" ? "Credit" : "Debit"} recorded.`,
      balanceUsd: adjustment.balanceUsd,
    });
  } catch (err) {
    req.log.error({ err, userId }, "Failed to adjust user balance");
    res.status(500).json({ error: "Could not record the balance adjustment." });
  }
});

router.post("/admin/users/:userId/grant-admin", async (req, res): Promise<void> => {
  const userId = Array.isArray(req.params.userId) ? req.params.userId[0] : req.params.userId;
  if (!userId || userId.length > 128) {
    adminError(res, 400, "Invalid user ID.");
    return;
  }
  try {
    const user = await clerkClient.users.getUser(userId);
    const publicMetadata = user.publicMetadata as Record<string, unknown>;
    if (publicMetadata.role !== "admin") {
      await clerkClient.users.updateUserMetadata(userId, {
        publicMetadata: { ...publicMetadata, role: "admin" },
      });
    }
    res.json({ ok: true, message: "Admin access granted." });
  } catch (err) {
    if (typeof err === "object" && err !== null && "status" in err && err.status === 404) {
      adminError(res, 404, "User not found.");
      return;
    }
    req.log.error({ err, userId }, "Failed to grant admin access");
    res.status(503).json({ error: "Could not grant admin access right now." });
  }
});

router.get("/admin/data", async (req, res): Promise<void> => {
  try {
    const [
      tickets,
      applications,
      bases,
      cards,
      orders,
      redeemCodes,
      settingRows,
      allTickets,
      allApplications,
      allCards,
      allOrders,
      allRedeemCodes,
      manualRequests,
      announcements,
    ] = await Promise.all([
      db.select().from(supportTicketsTable).orderBy(desc(supportTicketsTable.updatedAt)).limit(100),
      db.select().from(roleApplicationsTable).orderBy(desc(roleApplicationsTable.createdAt)).limit(100),
      db.select().from(cardBasesTable).orderBy(asc(cardBasesTable.name)),
      db.select().from(cardInventoryTable).orderBy(desc(cardInventoryTable.createdAt)).limit(300),
      db.select().from(giftCardOrdersTable).orderBy(desc(giftCardOrdersTable.createdAt)).limit(200),
      db.select().from(redeemCodesTable).orderBy(desc(redeemCodesTable.createdAt)).limit(200),
      db.select().from(siteSettingsTable),
      db.select({ id: supportTicketsTable.id, status: supportTicketsTable.status }).from(supportTicketsTable),
      db.select({ status: roleApplicationsTable.status }).from(roleApplicationsTable),
      db.select({ base: cardInventoryTable.base, status: cardInventoryTable.status }).from(cardInventoryTable),
      db.select({ total: giftCardOrdersTable.totalPriceUsd }).from(giftCardOrdersTable),
      db.select({ redeemedBy: redeemCodesTable.redeemedBy }).from(redeemCodesTable),
      db.select().from(manualDepositRequestsTable)
        .where(eq(manualDepositRequestsTable.status, "pending"))
        .orderBy(desc(manualDepositRequestsTable.createdAt))
        .limit(200),
      db.select().from(accountAnnouncementsTable)
        .orderBy(desc(accountAnnouncementsTable.publishedAt), desc(accountAnnouncementsTable.id))
        .limit(100),
    ]);

    const messages = tickets.length
      ? await db
          .select({ ticketId: supportTicketMessagesTable.ticketId })
          .from(supportTicketMessagesTable)
          .where(inArray(supportTicketMessagesTable.ticketId, tickets.map((ticket) => ticket.id)))
      : [];
    const messageCounts = new Map<number, number>();
    for (const message of messages) {
      messageCounts.set(message.ticketId, (messageCounts.get(message.ticketId) ?? 0) + 1);
    }

    const inventoryByBase = new Map<string, { total: number; available: number }>();
    for (const card of allCards) {
      const row = inventoryByBase.get(card.base) ?? { total: 0, available: 0 };
      row.total += 1;
      if (card.status === "available") row.available += 1;
      inventoryByBase.set(card.base, row);
    }
    const baseNames = new Set([...bases.map((base) => base.name), ...inventoryByBase.keys()]);

    const settingMap = new Map(settingRows.map((row) => [row.key, row.value]));
    const settings = {
      cashapp: settingMap.get("cashapp") ?? process.env.CASHAPP_RECIPIENT?.trim() ?? "Message support for the Cash App tag",
      chime: settingMap.get("chime") ?? process.env.CHIME_RECIPIENT?.trim() ?? "",
      applepay: settingMap.get("applepay") ?? process.env.APPLE_PAY_RECIPIENT?.trim() ?? "",
      zelle: settingMap.get("zelle") ?? process.env.ZELLE_RECIPIENT?.trim() ?? "",
      minAmountUsd: (() => {
        const amount = Number(settingMap.get("min_deposit_usd"));
        return Number.isFinite(amount) && amount >= 0.01 && amount <= MAX_MIN_DEPOSIT_USD
          ? Math.round(amount * 100) / 100
          : DEFAULT_MIN_DEPOSIT_USD;
      })(),
    };

    res.set("Cache-Control", "no-store, max-age=0");
    res.json({
      stats: {
        openTickets: allTickets.filter((ticket) => ticket.status === "open").length,
        pendingApplications: allApplications.filter((application) => application.status === "pending").length,
        availableCards: allCards.filter((card) => card.status === "available").length,
        orders: allOrders.length,
        orderRevenueUsd: Math.round(allOrders.reduce((sum, order) => sum + Number(order.total), 0) * 100) / 100,
        unusedRedeemCodes: allRedeemCodes.filter((code) => !code.redeemedBy).length,
      },
      tickets: tickets.map((ticket) => ({
        id: ticket.id,
        userId: ticket.userId,
        issueType: ticket.issueType,
        relatedType: ticket.relatedType,
        relatedRef: ticket.relatedRef,
        subject: ticket.subject,
        status: ticket.status,
        messageCount: messageCounts.get(ticket.id) ?? 0,
        attachmentsCount: ticket.attachments.length,
        createdAt: ticket.createdAt.toISOString(),
        updatedAt: ticket.updatedAt.toISOString(),
      })),
      applications: applications.map((application) => ({
        id: application.id,
        userId: application.userId,
        role: application.role,
        message: application.message,
        status: application.status,
        createdAt: application.createdAt.toISOString(),
      })),
      bases: Array.from(baseNames).map((name) => {
        const base = bases.find((item) => item.name === name);
        const counts = inventoryByBase.get(name) ?? { total: 0, available: 0 };
        return {
          id: base?.id ?? 0,
          name,
          description: base?.description ?? "",
          defaultPriceUsd: Number(base?.defaultPriceUsd ?? "0.60"),
          cardCount: counts.total,
          availableCount: counts.available,
          createdAt: (base?.createdAt ?? new Date(0)).toISOString(),
        };
      }).sort((a, b) => a.name.localeCompare(b.name)),
      cards: cards.map((card) => ({
        id: card.id,
        base: card.base,
        serial: card.serial,
        priceUsd: Number(card.priceUsd),
        status: card.status,
        createdAt: card.createdAt.toISOString(),
      })),
      orders: orders.map((order) => ({
        id: order.id,
        orderCode: order.orderCode,
        userId: order.userId,
        cardName: cardsCopy(order.cardName),
        sku: order.sku,
        brand: order.brand,
        quantity: order.quantity,
        totalPriceUsd: Number(order.totalPriceUsd),
        status: order.status,
        createdAt: order.createdAt.toISOString(),
      })),
      redeemCodes: redeemCodes.map((code) => ({
        id: code.id,
        code: code.code,
        amountUsd: Number(code.amountUsd),
        redeemedBy: code.redeemedBy,
        expiresAt: code.expiresAt?.toISOString() ?? null,
        createdAt: code.createdAt.toISOString(),
      })),
      manualRequests: manualRequests.map((request) => ({
        id: request.id,
        userId: request.userId,
        method: request.method,
        amountUsd: Number(request.amountUsd),
        note: request.note,
        recipient: request.recipient,
        status: request.status,
        createdAt: request.createdAt.toISOString(),
      })),
      announcements: announcements.map((announcement) => ({
        id: announcement.id,
        title: announcement.title,
        message: announcement.message,
        createdBy: announcement.createdBy,
        createdAt: announcement.createdAt.toISOString(),
        publishedAt: announcement.publishedAt.toISOString(),
      })),
      settings,
    });
  } catch (err) {
    req.log.error({ err }, "Failed to load admin dashboard data");
    res.status(500).json({ error: "Failed to load admin dashboard data." });
  }
});

router.post("/admin/announcements", async (req, res): Promise<void> => {
  const parsed = PublishAnnouncementBody.safeParse(req.body);
  if (!parsed.success) {
    adminError(res, 400, "Enter a title and message within the length limits.");
    return;
  }
  const createdBy = getAuth(req).userId;
  if (!createdBy) {
    adminError(res, 401, "Authentication required.");
    return;
  }
  const title = parsed.data.title.trim();
  const message = parsed.data.message.trim();
  if (!title || !message) {
    adminError(res, 400, "Enter a title and message.");
    return;
  }

  try {
    const [announcement] = await db
      .insert(accountAnnouncementsTable)
      .values({ title, message, createdBy })
      .returning();
    res.set("Cache-Control", "no-store, max-age=0");
    res.status(201).json(PublishAnnouncementResponse.parse({
      id: announcement.id,
      title: announcement.title,
      message: announcement.message,
      createdBy: announcement.createdBy,
      createdAt: announcement.createdAt,
      publishedAt: announcement.publishedAt,
    }));
  } catch (err) {
    req.log.error({ err }, "Failed to publish account announcement");
    res.status(500).json({ error: "Could not publish this announcement." });
  }
});

router.get("/admin/manual-deposits/history", async (req, res): Promise<void> => {
  const parsed = GetAdminManualDepositHistoryQueryParams.safeParse(req.query);
  if (!parsed.success) {
    adminError(res, 400, "Choose approved or rejected and a valid history page.");
    return;
  }

  const { status, limit, offset } = parsed.data;
  const statusCondition =
    status === "approved"
      ? inArray(manualDepositRequestsTable.status, ["completed", "approved"])
      : eq(manualDepositRequestsTable.status, "rejected");

  try {
    const [countRows, requests] = await Promise.all([
      db
        .select({ total: sql<number>`count(*)`.mapWith(Number) })
        .from(manualDepositRequestsTable)
        .where(statusCondition),
      db
        .select()
        .from(manualDepositRequestsTable)
        .where(statusCondition)
        .orderBy(
          desc(sql`coalesce(${manualDepositRequestsTable.reviewedAt}, ${manualDepositRequestsTable.updatedAt})`),
          desc(manualDepositRequestsTable.id),
        )
        .limit(limit)
        .offset(offset),
    ]);

    const response = GetAdminManualDepositHistoryResponse.parse({
      items: requests.map((request) => ({
        id: request.id,
        userId: request.userId,
        method: request.method,
        amountUsd: Number(request.amountUsd),
        note: request.note,
        recipient: request.recipient,
        status,
        createdAt: request.createdAt,
        reviewedBy: request.reviewedBy,
        reviewedAt: request.reviewedAt ?? request.updatedAt,
      })),
      total: countRows[0]?.total ?? 0,
      limit,
      offset,
    });

    res.set("Cache-Control", "private, no-store, max-age=0");
    res.json(response);
  } catch (err) {
    req.log.error({ err, status, offset, limit }, "Failed to load manual deposit decision history");
    res.status(500).json({ error: "Failed to load manual deposit decision history." });
  }
});

router.get("/admin/tickets/:ticketId", async (req, res): Promise<void> => {
  const ticketId = Number(req.params.ticketId);
  if (!Number.isInteger(ticketId) || ticketId < 1) {
    adminError(res, 400, "Invalid ticket ID.");
    return;
  }
  try {
    const [ticket] = await db
      .select()
      .from(supportTicketsTable)
      .where(eq(supportTicketsTable.id, ticketId))
      .limit(1);
    if (!ticket) {
      adminError(res, 404, "Ticket not found.");
      return;
    }
    const messages = await db
      .select()
      .from(supportTicketMessagesTable)
      .where(eq(supportTicketMessagesTable.ticketId, ticketId))
      .orderBy(asc(supportTicketMessagesTable.createdAt));
    res.set("Cache-Control", "no-store, max-age=0");
    res.json({
      ticket: {
        id: ticket.id,
        userId: ticket.userId,
        issueType: ticket.issueType,
        relatedType: ticket.relatedType,
        relatedRef: ticket.relatedRef,
        subject: ticket.subject,
        status: ticket.status,
        messageCount: messages.length,
        attachmentsCount: ticket.attachments.length,
        createdAt: ticket.createdAt.toISOString(),
        updatedAt: ticket.updatedAt.toISOString(),
      },
      messages: messages.map((message) => ({
        id: message.id,
        senderRole: message.senderRole,
        body: message.body,
        createdAt: message.createdAt.toISOString(),
      })),
      attachments: ticket.attachments,
    });
  } catch (err) {
    req.log.error({ err, ticketId }, "Failed to load admin ticket");
    res.status(500).json({ error: "Failed to load ticket conversation." });
  }
});

router.post("/admin/actions", async (req, res): Promise<void> => {
  const body = (req.body ?? {}) as ActionBody;
  const action = asText(body.action);
  const id = Number(body.id);
  const now = new Date();

  try {
    switch (action) {
      case "reply_ticket": {
        const message = asText(body.message);
        if (!Number.isInteger(id) || id < 1 || !message || message.length > 4000) {
          adminError(res, 400, "Enter a valid ticket ID and reply under 4,000 characters.");
          return;
        }
        const [ticket] = await db.select().from(supportTicketsTable).where(eq(supportTicketsTable.id, id)).limit(1);
        if (!ticket) {
          adminError(res, 404, "Ticket not found.");
          return;
        }
        if (ticket.status !== "open") {
          adminError(res, 409, "Reopen this ticket before replying.");
          return;
        }
        await db.insert(supportTicketMessagesTable).values({ ticketId: id, senderRole: "admin", body: message });
        await db.update(supportTicketsTable).set({ updatedAt: now }).where(eq(supportTicketsTable.id, id));
        res.json({ ok: true, message: "Reply sent." });
        return;
      }
      case "set_ticket_status": {
        if (!Number.isInteger(id) || id < 1 || !["open", "closed"].includes(asText(body.status))) {
          adminError(res, 400, "Choose a valid ticket status.");
          return;
        }
        const status = asText(body.status);
        const [ticket] = await db
          .update(supportTicketsTable)
          .set({ status, closedAt: status === "closed" ? now : null, updatedAt: now })
          .where(eq(supportTicketsTable.id, id))
          .returning({ id: supportTicketsTable.id });
        if (!ticket) {
          adminError(res, 404, "Ticket not found.");
          return;
        }
        res.json({ ok: true, message: `Ticket ${status}.` });
        return;
      }
      case "review_application": {
        if (!Number.isInteger(id) || id < 1 || !["approved", "rejected"].includes(asText(body.status))) {
          adminError(res, 400, "Choose approve or reject for this application.");
          return;
        }
        const [application] = await db
          .update(roleApplicationsTable)
          .set({ status: asText(body.status), updatedAt: now })
          .where(and(eq(roleApplicationsTable.id, id), eq(roleApplicationsTable.status, "pending")))
          .returning({ id: roleApplicationsTable.id });
        if (!application) {
          adminError(res, 404, "Pending application not found.");
          return;
        }
        res.json({ ok: true, message: `Application ${asText(body.status)}.` });
        return;
      }
      case "review_manual_deposit": {
        const decision = asText(body.status);
        if (!Number.isInteger(id) || id < 1 || !["approved", "rejected"].includes(decision)) {
          adminError(res, 400, "Choose approve or reject for this deposit request.");
          return;
        }
        const [request] = await db
          .update(manualDepositRequestsTable)
          .set({
            status: decision === "approved" ? "completed" : "rejected",
            reviewedBy: getAuth(req).userId ?? null,
            reviewedAt: now,
            updatedAt: now,
          })
          .where(and(eq(manualDepositRequestsTable.id, id), eq(manualDepositRequestsTable.status, "pending")))
          .returning({ id: manualDepositRequestsTable.id });
        if (!request) {
          adminError(res, 409, "This deposit request has already been reviewed or is no longer pending.");
          return;
        }
        res.json({ ok: true, message: `Deposit request ${decision}.` });
        return;
      }
      case "create_base": {
        const name = asText(body.name);
        const description = asText(body.description);
        const priceUsd = validAmount(body.priceUsd, 10000);
        if (!name || name.length > 80 || description.length > 500 || priceUsd === null) {
          adminError(res, 400, "Provide a base name, description under 500 characters, and a valid unit price.");
          return;
        }
        const [base] = await db
          .insert(cardBasesTable)
          .values({ name, description, defaultPriceUsd: priceUsd.toFixed(2) })
          .onConflictDoNothing({ target: cardBasesTable.name })
          .returning({ id: cardBasesTable.id });
        if (!base) {
          adminError(res, 409, "A base with that name already exists.");
          return;
        }
        res.status(201).json({ ok: true, message: "Base created." });
        return;
      }
      case "bulk_add_cards": {
        const base = asText(body.base);
        const priceUsd = validAmount(body.priceUsd, 10000);
        const serials = Array.isArray(body.serials)
          ? body.serials.map(asText).filter((serial) => serial.length > 0)
          : [];
        if (!base || priceUsd === null || serials.length === 0 || serials.length > MAX_BULK_CARDS) {
          adminError(res, 400, `Choose a base, enter a valid price, and provide 1–${MAX_BULK_CARDS} serials.`);
          return;
        }
        if (serials.some((serial) => serial.length > 500 || /[\u0000-\u001f]/.test(serial))) {
          adminError(res, 400, "Each serial must be 500 characters or fewer and cannot contain control characters.");
          return;
        }
        const uniqueSerials = Array.from(new Set(serials));
        const inserted = await db
          .insert(cardInventoryTable)
          .values(uniqueSerials.map((serial) => ({ base, serial, priceUsd: priceUsd.toFixed(2) })))
          .onConflictDoNothing({ target: cardInventoryTable.serial })
          .returning({ id: cardInventoryTable.id });
        const duplicateCount = serials.length - inserted.length;
        res.status(201).json({
          ok: true,
          message: `${inserted.length} card${inserted.length === 1 ? "" : "s"} added; ${duplicateCount} duplicate${duplicateCount === 1 ? "" : "s"} skipped.`,
        });
        return;
      }
      case "delete_card": {
        if (!Number.isInteger(id) || id < 1) {
          adminError(res, 400, "Invalid card ID.");
          return;
        }
        const [deleted] = await db
          .delete(cardInventoryTable)
          .where(and(eq(cardInventoryTable.id, id), eq(cardInventoryTable.status, "available")))
          .returning({ id: cardInventoryTable.id });
        if (!deleted) {
          adminError(res, 404, "Available card not found.");
          return;
        }
        res.json({ ok: true, message: "Card removed from inventory." });
        return;
      }
      case "update_settings": {
        const cashapp = asText(body.cashapp);
        const chime = asText(body.chime);
        const applepay = asText(body.applepay);
        const zelle = asText(body.zelle);
        const rawMinAmountUsd = Number(body.minAmountUsd);
        const minAmountUsd = Number.isFinite(rawMinAmountUsd) && rawMinAmountUsd >= 0.01 && rawMinAmountUsd <= MAX_MIN_DEPOSIT_USD
          ? Math.round(rawMinAmountUsd * 100) / 100
          : null;
        if (
          cashapp.length > 255 ||
          chime.length > 255 ||
          applepay.length > 255 ||
          zelle.length > 255 ||
          minAmountUsd === null
        ) {
          adminError(res, 400, "Recipient details must be 255 characters or fewer and the minimum must be between $0.01 and $10,000.");
          return;
        }
        await db
          .insert(siteSettingsTable)
          .values([
            { key: "cashapp", value: cashapp, updatedAt: now },
            { key: "chime", value: chime, updatedAt: now },
            { key: "applepay", value: applepay, updatedAt: now },
            { key: "zelle", value: zelle, updatedAt: now },
            { key: "min_deposit_usd", value: minAmountUsd.toFixed(2), updatedAt: now },
          ])
          .onConflictDoUpdate({
            target: siteSettingsTable.key,
            set: { value: sql`excluded.value`, updatedAt: now },
          });
        res.json({ ok: true, message: "Deposit settings saved." });
        return;
      }
      case "create_redeem_codes": {
        const amountUsd = validAmount(body.amountUsd);
        const count = body.count === undefined ? 1 : Number(body.count);
        const expiresInDays = body.expiresInDays === undefined ? null : Number(body.expiresInDays);
        const customCode = asText(body.code).toUpperCase();
        if (
          amountUsd === null ||
          !Number.isInteger(count) ||
          count < 1 ||
          count > 100 ||
          (expiresInDays !== null && (!Number.isInteger(expiresInDays) || expiresInDays < 1 || expiresInDays > 3650)) ||
          (customCode && (count !== 1 || customCode.length > 64 || !/^[A-Z0-9-]+$/.test(customCode)))
        ) {
          adminError(res, 400, "Enter a valid amount, quantity, optional expiry, and custom code.");
          return;
        }
        const expiresAt = expiresInDays === null
          ? null
          : new Date(now.getTime() + expiresInDays * 24 * 60 * 60 * 1000);
        const created = [];
        for (let i = 0; i < count; i++) {
          const code = customCode || `LOOFY-${randomBytes(6).toString("hex").toUpperCase()}`;
          const [row] = await db
            .insert(redeemCodesTable)
            .values({ code, amountUsd: amountUsd.toFixed(2), expiresAt })
            .onConflictDoNothing({ target: redeemCodesTable.code })
            .returning();
          if (!row && customCode) {
            adminError(res, 409, "That redeem code already exists.");
            return;
          }
          if (row) {
            created.push({
              id: row.id,
              code: row.code,
              amountUsd: Number(row.amountUsd),
              redeemedBy: row.redeemedBy,
              expiresAt: row.expiresAt?.toISOString() ?? null,
              createdAt: row.createdAt.toISOString(),
            });
          } else {
            i--;
          }
        }
        res.status(201).json({
          ok: true,
          message: `${created.length} redeem code${created.length === 1 ? "" : "s"} created.`,
          createdCodes: created,
        });
        return;
      }
      case "delete_redeem_code": {
        if (!Number.isInteger(id) || id < 1) {
          adminError(res, 400, "Invalid redeem code ID.");
          return;
        }
        const [deleted] = await db
          .delete(redeemCodesTable)
          .where(and(eq(redeemCodesTable.id, id), isNull(redeemCodesTable.redeemedBy)))
          .returning({ id: redeemCodesTable.id });
        if (!deleted) {
          adminError(res, 404, "Unused redeem code not found.");
          return;
        }
        res.json({ ok: true, message: "Unused redeem code revoked." });
        return;
      }
      default:
        adminError(res, 400, "Unknown admin action.");
    }
  } catch (err) {
    req.log.error({ err, action }, "Admin action failed");
    res.status(500).json({ error: "The admin action could not be completed." });
  }
});

export default router;

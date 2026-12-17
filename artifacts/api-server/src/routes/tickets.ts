import { Router, type IRouter } from "express";
import { getAuth } from "@clerk/express";
import { and, asc, desc, eq, gte, inArray } from "drizzle-orm";
import {
  db,
  supportTicketMessagesTable,
  supportTicketsTable,
  type SupportTicket,
} from "@workspace/db";

const router: IRouter = Router();

const MAX_TICKETS_PER_24H = 5;
const MAX_SUBJECT_LENGTH = 200;
const MAX_MESSAGE_LENGTH = 4000;
const MAX_ATTACHMENTS = 3;
const MAX_ATTACHMENT_DATAURL_CHARS = 3_600_000; // ~2.5MB binary base64-encoded
const ALLOWED_IMAGE_PREFIXES = [
  "data:image/jpeg;base64,",
  "data:image/png;base64,",
  "data:image/webp;base64,",
  "data:image/gif;base64,",
];

function serializeTicket(row: SupportTicket, messageCount: number) {
  return {
    id: row.id,
    issueType: row.issueType,
    relatedType: row.relatedType,
    relatedRef: row.relatedRef,
    subject: row.subject,
    status: row.status as "open" | "closed",
    messageCount,
    attachments: row.attachments ?? [],
    closedAt: row.closedAt ? row.closedAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

router.get("/tickets", async (req, res): Promise<void> => {
  const { userId } = getAuth(req);
  if (!userId) {
    res.status(401).json({ error: "Authentication required." });
    return;
  }

  try {
    const tickets = await db
      .select()
      .from(supportTicketsTable)
      .where(eq(supportTicketsTable.userId, userId))
      .orderBy(desc(supportTicketsTable.createdAt))
      .limit(100);

    const countsByTicket = new Map<number, number>();
    if (tickets.length > 0) {
      const msgs = await db
        .select({ ticketId: supportTicketMessagesTable.ticketId })
        .from(supportTicketMessagesTable)
        .where(
          inArray(
            supportTicketMessagesTable.ticketId,
            tickets.map((t) => t.id),
          ),
        );
      for (const m of msgs) {
        countsByTicket.set(m.ticketId, (countsByTicket.get(m.ticketId) ?? 0) + 1);
      }
    }

    res.set("Cache-Control", "no-store, max-age=0");
    res.json({
      tickets: tickets.map((t) => serializeTicket(t, countsByTicket.get(t.id) ?? 0)),
    });
  } catch (err) {
    req.log.error({ err }, "Failed to load support tickets");
    res.status(500).json({ error: "Failed to load support tickets." });
  }
});

router.post("/tickets", async (req, res): Promise<void> => {
  const { userId } = getAuth(req);
  if (!userId) {
    res.status(401).json({ error: "Authentication required." });
    return;
  }

  const body = (req.body ?? {}) as Record<string, unknown>;
  const issueType = typeof body.issueType === "string" ? body.issueType.trim() : "";
  const relatedType = typeof body.relatedType === "string" ? body.relatedType.trim() : "None";
  const relatedRef =
    typeof body.relatedRef === "string" && body.relatedRef.trim() ? body.relatedRef.trim().slice(0, 120) : null;
  const subject = typeof body.subject === "string" ? body.subject.trim() : "";
  const message = typeof body.message === "string" ? body.message.trim() : "";
  const rawAttachments = Array.isArray(body.attachments) ? body.attachments : [];

  if (!issueType) {
    res.status(400).json({ error: "Please select an issue type." });
    return;
  }
  if (!subject || subject.length > MAX_SUBJECT_LENGTH) {
    res.status(400).json({ error: `Subject must be between 1 and ${MAX_SUBJECT_LENGTH} characters.` });
    return;
  }
  if (!message || message.length > MAX_MESSAGE_LENGTH) {
    res.status(400).json({ error: `Message must be between 1 and ${MAX_MESSAGE_LENGTH} characters.` });
    return;
  }
  if (rawAttachments.length > MAX_ATTACHMENTS) {
    res.status(400).json({ error: `You can attach up to ${MAX_ATTACHMENTS} images.` });
    return;
  }

  const attachments: Array<{ name: string; dataUrl: string }> = [];
  for (const item of rawAttachments) {
    if (!item || typeof item !== "object") continue;
    const rec = item as Record<string, unknown>;
    const name = typeof rec.name === "string" ? rec.name.slice(0, 120) : "proof.png";
    const dataUrl = typeof rec.dataUrl === "string" ? rec.dataUrl : "";
    const allowed = ALLOWED_IMAGE_PREFIXES.some((prefix) => dataUrl.startsWith(prefix));
    if (!allowed || dataUrl.length > MAX_ATTACHMENT_DATAURL_CHARS) {
      res.status(400).json({ error: "Attachments must be JPEG, PNG, WEBP, or GIF images under 2.5MB each." });
      return;
    }
    attachments.push({ name, dataUrl });
  }

  try {
    const since24h = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const recent = await db
      .select({ id: supportTicketsTable.id })
      .from(supportTicketsTable)
      .where(
        and(
          eq(supportTicketsTable.userId, userId),
          gte(supportTicketsTable.createdAt, since24h),
        ),
      );

    if (recent.length >= MAX_TICKETS_PER_24H) {
      res.status(429).json({
        error: "You can only create 5 tickets in 24 hours. Please wait before opening another ticket.",
      });
      return;
    }

    const [ticket] = await db
      .insert(supportTicketsTable)
      .values({
        userId,
        issueType,
        relatedType: relatedType || "None",
        relatedRef,
        subject,
        status: "open",
        attachments,
      })
      .returning();

    const now = new Date();
    await db.insert(supportTicketMessagesTable).values([
      {
        ticketId: ticket.id,
        senderRole: "user",
        body: message,
        createdAt: now,
      },
      {
        ticketId: ticket.id,
        senderRole: "system",
        body: "This is an automated reply. You will receive an actual reply within 12 hours or so.",
        createdAt: new Date(now.getTime() + 1000),
      },
    ]);

    res.status(201).json({ ticket: serializeTicket(ticket, 2) });
  } catch (err) {
    req.log.error({ err }, "Failed to create support ticket");
    res.status(500).json({ error: "Failed to create support ticket." });
  }
});

router.get("/tickets/:id", async (req, res): Promise<void> => {
  const { userId } = getAuth(req);
  if (!userId) {
    res.status(401).json({ error: "Authentication required." });
    return;
  }

  const ticketId = Number(req.params.id);
  if (!Number.isInteger(ticketId) || ticketId <= 0) {
    res.status(400).json({ error: "Invalid ticket ID." });
    return;
  }

  try {
    const [ticket] = await db
      .select()
      .from(supportTicketsTable)
      .where(and(eq(supportTicketsTable.id, ticketId), eq(supportTicketsTable.userId, userId)))
      .limit(1);

    if (!ticket) {
      res.status(404).json({ error: "Ticket not found." });
      return;
    }

    const messages = await db
      .select()
      .from(supportTicketMessagesTable)
      .where(eq(supportTicketMessagesTable.ticketId, ticket.id))
      .orderBy(asc(supportTicketMessagesTable.createdAt));

    res.set("Cache-Control", "no-store, max-age=0");
    res.json({
      ticket: serializeTicket(ticket, messages.length),
      messages: messages.map((m) => ({
        id: m.id,
        senderRole: m.senderRole as "user" | "system" | "admin",
        body: m.body,
        createdAt: m.createdAt.toISOString(),
      })),
    });
  } catch (err) {
    req.log.error({ err, ticketId }, "Failed to load ticket details");
    res.status(500).json({ error: "Failed to load ticket details." });
  }
});

router.post("/tickets/:id/messages", async (req, res): Promise<void> => {
  const { userId } = getAuth(req);
  if (!userId) {
    res.status(401).json({ error: "Authentication required." });
    return;
  }

  const ticketId = Number(req.params.id);
  if (!Number.isInteger(ticketId) || ticketId <= 0) {
    res.status(400).json({ error: "Invalid ticket ID." });
    return;
  }

  const body = (req.body ?? {}) as Record<string, unknown>;
  const messageText = typeof body.message === "string" ? body.message.trim() : "";
  if (!messageText || messageText.length > MAX_MESSAGE_LENGTH) {
    res.status(400).json({ error: "Enter a message to send." });
    return;
  }

  try {
    const [ticket] = await db
      .select()
      .from(supportTicketsTable)
      .where(and(eq(supportTicketsTable.id, ticketId), eq(supportTicketsTable.userId, userId)))
      .limit(1);

    if (!ticket) {
      res.status(404).json({ error: "Ticket not found." });
      return;
    }

    if (ticket.status === "closed") {
      res.status(409).json({ error: "This ticket is closed." });
      return;
    }

    const now = new Date();
    const [inserted] = await db
      .insert(supportTicketMessagesTable)
      .values({
        ticketId: ticket.id,
        senderRole: "user",
        body: messageText,
        createdAt: now,
      })
      .returning();

    await db
      .update(supportTicketsTable)
      .set({ updatedAt: now })
      .where(eq(supportTicketsTable.id, ticket.id));

    res.status(201).json({
      message: {
        id: inserted.id,
        senderRole: inserted.senderRole as "user" | "system" | "admin",
        body: inserted.body,
        createdAt: inserted.createdAt.toISOString(),
      },
    });
  } catch (err) {
    req.log.error({ err, ticketId }, "Failed to post ticket message");
    res.status(500).json({ error: "Failed to send message." });
  }
});

router.post("/tickets/:id/close", async (req, res): Promise<void> => {
  const { userId } = getAuth(req);
  if (!userId) {
    res.status(401).json({ error: "Authentication required." });
    return;
  }

  const ticketId = Number(req.params.id);
  if (!Number.isInteger(ticketId) || ticketId <= 0) {
    res.status(400).json({ error: "Invalid ticket ID." });
    return;
  }

  try {
    const now = new Date();
    const [updated] = await db
      .update(supportTicketsTable)
      .set({ status: "closed", closedAt: now, updatedAt: now })
      .where(and(eq(supportTicketsTable.id, ticketId), eq(supportTicketsTable.userId, userId)))
      .returning();

    if (!updated) {
      res.status(404).json({ error: "Ticket not found." });
      return;
    }

    res.json({ status: "closed", closedAt: now.toISOString() });
  } catch (err) {
    req.log.error({ err, ticketId }, "Failed to close ticket");
    res.status(500).json({ error: "Failed to close ticket." });
  }
});

export default router;

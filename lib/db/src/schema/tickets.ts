import { pgTable, serial, text, timestamp, integer, jsonb } from "drizzle-orm/pg-core";

export const supportTicketsTable = pgTable("support_tickets", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull(),
  issueType: text("issue_type").notNull(),
  relatedType: text("related_type").notNull().default("None"),
  relatedRef: text("related_ref"),
  subject: text("subject").notNull(),
  status: text("status").notNull().default("open"), // 'open' | 'closed'
  attachments: jsonb("attachments").$type<Array<{ name: string; dataUrl: string }>>().default([]).notNull(),
  closedAt: timestamp("closed_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const supportTicketMessagesTable = pgTable("support_ticket_messages", {
  id: serial("id").primaryKey(),
  ticketId: integer("ticket_id")
    .notNull()
    .references(() => supportTicketsTable.id, { onDelete: "cascade" }),
  senderRole: text("sender_role").notNull(), // 'user' | 'system' | 'admin'
  body: text("body").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export type SupportTicket = typeof supportTicketsTable.$inferSelect;
export type SupportTicketMessage = typeof supportTicketMessagesTable.$inferSelect;

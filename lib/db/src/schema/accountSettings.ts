import { pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";

export const accountDeletionRequestsTable = pgTable("account_deletion_requests", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull(),
  status: text("status").notNull().default("pending"), // 'pending' | 'approved' | 'cancelled'
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export type AccountDeletionRequest = typeof accountDeletionRequestsTable.$inferSelect;

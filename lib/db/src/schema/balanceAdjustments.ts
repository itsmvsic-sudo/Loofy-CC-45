import {
  numeric,
  pgTable,
  serial,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

export const balanceAdjustmentsTable = pgTable("balance_adjustments", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull(),
  adminUserId: text("admin_user_id").notNull(),
  direction: text("direction").notNull(), // 'credit' | 'debit'
  amountUsd: numeric("amount_usd", { precision: 12, scale: 2 }).notNull(),
  reason: text("reason").notNull(),
  balanceBeforeUsd: numeric("balance_before_usd", { precision: 12, scale: 2 }).notNull(),
  balanceAfterUsd: numeric("balance_after_usd", { precision: 12, scale: 2 }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export type BalanceAdjustment = typeof balanceAdjustmentsTable.$inferSelect;

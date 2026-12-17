import { pgTable, serial, text, numeric, timestamp } from "drizzle-orm/pg-core";

export const depositsTable = pgTable("deposits", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull(),
  paymentId: text("payment_id").notNull().unique(),
  orderId: text("order_id").notNull().unique(),
  priceAmount: numeric("price_amount", { precision: 12, scale: 2 }).notNull(),
  priceCurrency: text("price_currency").notNull().default("usd"),
  payAmount: text("pay_amount").notNull(),
  actuallyPaid: text("actually_paid"),
  payCurrency: text("pay_currency").notNull(),
  coinSymbol: text("coin_symbol").notNull(),
  coinName: text("coin_name").notNull(),
  networkName: text("network_name").notNull(),
  payAddress: text("pay_address").notNull(),
  payinExtraId: text("payin_extra_id"),
  status: text("status").notNull().default("waiting"),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const manualDepositRequestsTable = pgTable("manual_deposit_requests", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull(),
  method: text("method").notNull(), // 'cashapp' | 'chime' | 'applepay' | 'zelle'
  amountUsd: numeric("amount_usd", { precision: 12, scale: 2 }).notNull(),
  note: text("note").notNull().unique(),
  recipient: text("recipient").notNull(),
  status: text("status").notNull().default("pending"), // 'pending' | 'completed' | 'rejected' | 'expired'
  expiresAt: timestamp("expires_at", { withTimezone: true }),
  reviewedBy: text("reviewed_by"),
  reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export type Deposit = typeof depositsTable.$inferSelect;
export type NewDeposit = typeof depositsTable.$inferInsert;
export type ManualDepositRequest = typeof manualDepositRequestsTable.$inferSelect;
export type NewManualDepositRequest = typeof manualDepositRequestsTable.$inferInsert;

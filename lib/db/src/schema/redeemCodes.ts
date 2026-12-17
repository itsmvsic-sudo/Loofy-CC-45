import { pgTable, serial, text, numeric, timestamp } from "drizzle-orm/pg-core";

export const redeemCodesTable = pgTable("redeem_codes", {
  id: serial("id").primaryKey(),
  code: text("code").notNull().unique(),
  amountUsd: numeric("amount_usd", { precision: 12, scale: 2 }).notNull(),
  redeemedBy: text("redeemed_by"),
  redeemedAt: timestamp("redeemed_at", { withTimezone: true }),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export type RedeemCode = typeof redeemCodesTable.$inferSelect;
export type NewRedeemCode = typeof redeemCodesTable.$inferInsert;

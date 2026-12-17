import { pgTable, serial, text, integer, timestamp } from "drizzle-orm/pg-core";

export const vipDailyPoolsTable = pgTable("vip_daily_pools", {
  id: serial("id").primaryKey(),
  utcDay: text("utc_day").notNull().unique(), // YYYY-MM-DD
  totalAllocated: integer("total_allocated").notNull().default(0),
  remaining: integer("remaining").notNull().default(0),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const vipClaimsTable = pgTable("vip_claims", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull(),
  utcDay: text("utc_day").notNull(), // YYYY-MM-DD
  quantity: integer("quantity").notNull(),
  tier: text("tier").notNull(), // 'normal' | 'vip' | 'leaderboard'
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export type VipDailyPool = typeof vipDailyPoolsTable.$inferSelect;
export type VipClaim = typeof vipClaimsTable.$inferSelect;

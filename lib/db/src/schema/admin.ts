import {
  boolean,
  numeric,
  pgTable,
  serial,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

export const siteSettingsTable = pgTable("site_settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const cardBasesTable = pgTable("card_bases", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  description: text("description").notNull().default(""),
  defaultPriceUsd: numeric("default_price_usd", { precision: 12, scale: 2 })
    .notNull()
    .default("25.00"),
  defaultDenominationUsd: numeric("default_denomination_usd", { precision: 12, scale: 2 })
    .notNull()
    .default("25.00"),
  defaultBrand: text("default_brand").notNull().default("VISA"),
  defaultCardType: text("default_card_type").notNull().default("PREPAID EGIFT"),
  defaultRegion: text("default_region").notNull().default("US"),
  defaultCurrency: text("default_currency").notNull().default("USD"),
  defaultDelivery: text("default_delivery").notNull().default("Instant Digital"),
  defaultIssuer: text("default_issuer").notNull().default("Sutton Bank"),
  refundable: boolean("refundable").notNull().default(true),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const cardInventoryTable = pgTable("card_inventory", {
  id: serial("id").primaryKey(),
  base: text("base").notNull(),
  serial: text("serial").notNull().unique(),
  priceUsd: numeric("price_usd", { precision: 12, scale: 2 }).notNull().default("0.60"),
  status: text("status").notNull().default("available"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const accountAnnouncementsTable = pgTable("account_announcements", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  message: text("message").notNull(),
  createdBy: text("created_by").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  publishedAt: timestamp("published_at", { withTimezone: true }).defaultNow().notNull(),
});

export type SiteSetting = typeof siteSettingsTable.$inferSelect;
export type CardBase = typeof cardBasesTable.$inferSelect;
export type CardInventory = typeof cardInventoryTable.$inferSelect;
export type AccountAnnouncement = typeof accountAnnouncementsTable.$inferSelect;

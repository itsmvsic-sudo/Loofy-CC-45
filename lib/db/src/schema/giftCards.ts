import {
  boolean,
  integer,
  numeric,
  pgTable,
  serial,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

export const giftCardsTable = pgTable("gift_cards", {
  id: serial("id").primaryKey(),
  sku: text("sku").notNull().unique(),
  cardNumber: text("card_number").notNull().default(""),
  bin: text("bin").notNull().default(""),
  issuer: text("issuer").notNull().default(""),
  city: text("city").notNull().default(""),
  state: text("state").notNull().default(""),
  zip: text("zip").notNull().default(""),
  name: text("name").notNull(),
  brand: text("brand").notNull(), // 'VISA' | 'MASTERCARD'
  cardType: text("card_type").notNull(), // 'PREPAID EGIFT' | 'PREPAID PHYSICAL' | 'RELOADABLE'
  denominationUsd: numeric("denomination_usd", { precision: 12, scale: 2 }).notNull(),
  activationFeeUsd: numeric("activation_fee_usd", { precision: 12, scale: 2 }).notNull(),
  priceUsd: numeric("price_usd", { precision: 12, scale: 2 }).notNull(),
  region: text("region").notNull(), // 'US' | 'CA' | 'UK' | 'EU'
  currency: text("currency").notNull().default("USD"),
  delivery: text("delivery").notNull(), // 'Instant Digital' | 'Physical Mail'
  base: text("base").notNull().default(""),
  stock: integer("stock").notNull().default(0),
  refundable: boolean("refundable").notNull().default(true),
  description: text("description").notNull(),
  serialPayload: text("serial_payload"),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const giftCardOrdersTable = pgTable("gift_card_orders", {
  id: serial("id").primaryKey(),
  orderCode: text("order_code").notNull().unique(),
  userId: text("user_id").notNull(),
  cardId: integer("card_id").notNull(),
  sku: text("sku").notNull(),
  cardName: text("card_name").notNull(),
  brand: text("brand").notNull(),
  denominationUsd: numeric("denomination_usd", { precision: 12, scale: 2 }).notNull(),
  unitPriceUsd: numeric("unit_price_usd", { precision: 12, scale: 2 }).notNull(),
  quantity: integer("quantity").notNull().default(1),
  totalPriceUsd: numeric("total_price_usd", { precision: 12, scale: 2 }).notNull(),
  status: text("status").notNull().default("completed"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export type GiftCard = typeof giftCardsTable.$inferSelect;
export type GiftCardOrder = typeof giftCardOrdersTable.$inferSelect;

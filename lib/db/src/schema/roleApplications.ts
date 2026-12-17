import { pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";

export const roleApplicationsTable = pgTable("role_applications", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull(),
  role: text("role").notNull(), // 'seller' | 'reseller'
  message: text("message").notNull().default(""),
  status: text("status").notNull().default("pending"), // 'pending' | 'approved' | 'rejected'
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export type RoleApplication = typeof roleApplicationsTable.$inferSelect;

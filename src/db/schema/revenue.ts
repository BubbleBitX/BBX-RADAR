import { sqliteTable, text, integer, index } from "drizzle-orm/sqlite-core";
import { sql } from "drizzle-orm";
import { users } from "./users";
import { products } from "./products";

/**
 * Outbound retailer clicks. This is the only revenue attribution we can
 * observe first-hand: a click. Purchases/conversions happen on the retailer
 * side, so revenue is estimated with declared assumptions, never fabricated.
 */
export const affiliateClicks = sqliteTable(
  "affiliate_clicks",
  {
    id: text("id").primaryKey(),
    // Nullable so revenue survives account deletion (SET NULL, not cascade).
    userId: text("user_id").references(() => users.id, { onDelete: "set null" }),
    productId: text("product_id").references(() => products.id, { onDelete: "set null" }),
    provider: text("provider").notNull().default("none"), // amazon, ebay, shopify, other, none
    source: text("source").notNull().default("product_page"), // product_page, alert, opportunities
    destinationUrl: text("destination_url").notNull(),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`),
  },
  (table) => [
    index("affiliate_clicks_created_idx").on(table.createdAt),
    index("affiliate_clicks_user_idx").on(table.userId),
    index("affiliate_clicks_provider_idx").on(table.provider),
  ],
);

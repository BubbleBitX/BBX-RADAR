import { sqliteTable, text, integer, real, index, uniqueIndex } from "drizzle-orm/sqlite-core";
import { sql } from "drizzle-orm";
import { users } from "./users";

export const retailers = sqliteTable("retailers", {
  id: text("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  country: text("country").notNull().default("US"),
  region: text("region"),
  websiteUrl: text("website_url"),
  logoUrl: text("logo_url"),
  sourceType: text("source_type").notNull().default("MANUAL"),
  adapterKey: text("adapter_key").notNull().default("manual"),
  isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
  apiBaseUrl: text("api_base_url"),
  authRequired: integer("auth_required", { mode: "boolean" }).notNull().default(false),
  rateLimitNotes: text("rate_limit_notes"),
  permissionNotes: text("permission_notes"),
  notes: text("notes"),
  healthStatus: text("health_status").notNull().default("unknown"),
  lastSuccessAt: integer("last_success_at", { mode: "timestamp_ms" }),
  lastError: text("last_error"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`),
});

export const products = sqliteTable("products", {
  id: text("id").primaryKey(),
  createdBy: text("created_by").references(() => users.id, { onDelete: "set null" }),
  title: text("title").notNull(),
  brand: text("brand"),
  category: text("category"),
  imageUrl: text("image_url"),
  canonicalUrl: text("canonical_url"),
  currency: text("currency").notNull().default("USD"),
  currentPrice: real("current_price"),
  msrpPrice: real("msrp_price"),
  availabilityStatus: text("availability_status").notNull().default("unknown"),
  isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
  isMonitored: integer("is_monitored", { mode: "boolean" }).notNull().default(true),
  metadataJson: text("metadata_json"),
  lastCheckedAt: integer("last_checked_at", { mode: "timestamp_ms" }),
  lastChangeAt: integer("last_change_at", { mode: "timestamp_ms" }),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`),
}, (t) => [
  index("products_title_idx").on(t.title),
  index("products_category_idx").on(t.category),
]);

export const watchlists = sqliteTable("watchlists", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull().default("My Watchlist"),
  description: text("description"),
  isDefault: integer("is_default", { mode: "boolean" }).notNull().default(false),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`),
});

export const watchlistItems = sqliteTable("watchlist_items", {
  id: text("id").primaryKey(),
  watchlistId: text("watchlist_id").notNull().references(() => watchlists.id, { onDelete: "cascade" }),
  productId: text("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  notes: text("notes"),
  priority: integer("priority").notNull().default(0),
  desiredPrice: real("desired_price"),
  notifyOnAnyDrop: integer("notify_on_any_drop", { mode: "boolean" }).notNull().default(true),
  notifyOnPriceDrop: integer("notify_on_price_drop", { mode: "boolean" }).notNull().default(true),
  notifyOnRestock: integer("notify_on_restock", { mode: "boolean" }).notNull().default(true),
  isPaused: integer("is_paused", { mode: "boolean" }).notNull().default(false),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`),
}, (t) => [
  uniqueIndex("watchlist_items_unique_idx").on(t.watchlistId, t.productId),
  index("watchlist_items_user_idx").on(t.userId),
]);

export const productSources = sqliteTable("product_sources", {
  id: text("id").primaryKey(),
  productId: text("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
  // Nullable: manual and demo sources have no retailer record.
  retailerId: text("retailer_id").references(() => retailers.id, { onDelete: "set null" }),
  sourceUrl: text("source_url").notNull(),
  externalProductId: text("external_product_id"),
  sourceType: text("source_type").notNull().default("MANUAL"),
  providerId: text("provider_id").notNull().default("manual"),
  isEnabled: integer("is_enabled", { mode: "boolean" }).notNull().default(true),
  failureCount: integer("failure_count").notNull().default(0),
  lastCheckedAt: integer("last_checked_at", { mode: "timestamp_ms" }),
  lastSuccessAt: integer("last_success_at", { mode: "timestamp_ms" }),
  lastError: text("last_error"),
  metadataJson: text("metadata_json"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`),
}, (t) => [
  index("product_sources_product_idx").on(t.productId),
]);

export const priceHistory = sqliteTable("price_history", {
  id: text("id").primaryKey(),
  productId: text("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
  sourceId: text("source_id").references(() => productSources.id, { onDelete: "set null" }),
  price: real("price").notNull(),
  currency: text("currency").notNull().default("USD"),
  availabilityStatus: text("availability_status").notNull().default("unknown"),
  rawPayloadJson: text("raw_payload_json"),
  observedAt: integer("observed_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`),
}, (t) => [
  index("price_history_product_idx").on(t.productId, t.observedAt),
]);

/**
 * Idempotent schema upgrade for existing SQLite/libSQL databases.
 * drizzle-kit push needs an interactive TTY for destructive rename prompts,
 * so this script applies the additive changes explicitly and rebuilds
 * product_sources (retailer_id became nullable).
 *
 * Safe to run repeatedly. Run with: npm run db:upgrade
 */
import { createClient } from "@libsql/client";

const url = process.env.DATABASE_URL || "file:./data/bbx-radar.db";
const client = createClient({
  url,
  authToken: process.env.DATABASE_AUTH_TOKEN || undefined,
});

async function columnExists(table: string, column: string): Promise<boolean> {
  const res = await client.execute(`PRAGMA table_info(${table})`);
  return res.rows.some((r) => String(r.name) === column);
}

async function tableExists(table: string): Promise<boolean> {
  const res = await client.execute({ sql: "SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?", args: [table] });
  return res.rows.length > 0;
}

async function addColumn(table: string, column: string, ddl: string) {
  if (!(await tableExists(table))) return;
  if (await columnExists(table, column)) return;
  await client.execute(`ALTER TABLE ${table} ADD COLUMN ${column} ${ddl}`);
  console.log(`added ${table}.${column}`);
}

async function main() {
  await addColumn("users", "workspace_mode", "TEXT NOT NULL DEFAULT 'shopping'");

  await addColumn("products", "created_by", "TEXT REFERENCES users(id) ON DELETE SET NULL");
  await addColumn("products", "msrp_price", "REAL");
  await addColumn("products", "is_monitored", "INTEGER NOT NULL DEFAULT 1");

  await addColumn("job_runs", "result_json", "TEXT");

  await addColumn("watchlist_items", "priority", "INTEGER NOT NULL DEFAULT 0");
  await addColumn("watchlist_items", "notify_on_price_drop", "INTEGER NOT NULL DEFAULT 1");
  await addColumn("watchlist_items", "is_paused", "INTEGER NOT NULL DEFAULT 0");

  // product_sources: retailer_id must be nullable and columns added.
  if (await tableExists("product_sources")) {
    const info = await client.execute("PRAGMA table_info(product_sources)");
    const retailer = info.rows.find((r) => String(r.name) === "retailer_id");
    const notNull = retailer ? Number(retailer.notnull) === 1 : false;
    if (notNull) {
      console.log("rebuilding product_sources (retailer_id -> nullable)");
      await client.execute("PRAGMA foreign_keys = OFF");
      await client.execute(`CREATE TABLE IF NOT EXISTS product_sources_new (
        id TEXT PRIMARY KEY NOT NULL,
        product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
        retailer_id TEXT REFERENCES retailers(id) ON DELETE SET NULL,
        source_url TEXT NOT NULL,
        external_product_id TEXT,
        source_type TEXT NOT NULL DEFAULT 'MANUAL',
        provider_id TEXT NOT NULL DEFAULT 'manual',
        is_enabled INTEGER NOT NULL DEFAULT 1,
        failure_count INTEGER NOT NULL DEFAULT 0,
        last_checked_at INTEGER,
        last_success_at INTEGER,
        last_error TEXT,
        metadata_json TEXT,
        created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
        updated_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000)
      )`);
      const cols = info.rows.map((r) => String(r.name));
      const pick = (name: string, fallback: string) => (cols.includes(name) ? name : fallback);
      await client.execute(`INSERT INTO product_sources_new (
        id, product_id, retailer_id, source_url, external_product_id, source_type, provider_id,
        is_enabled, failure_count, last_checked_at, last_success_at, last_error, metadata_json, created_at, updated_at
      ) SELECT
        id, product_id, retailer_id, source_url,
        ${pick("external_product_id", "NULL")}, ${pick("source_type", "'MANUAL'")}, ${pick("provider_id", "'manual'")},
        is_enabled, ${pick("failure_count", "0")}, last_checked_at, last_success_at, last_error,
        ${pick("metadata_json", "NULL")}, created_at, COALESCE(updated_at, created_at)
      FROM product_sources`);
      await client.execute("DROP TABLE product_sources");
      await client.execute("ALTER TABLE product_sources_new RENAME TO product_sources");
      await client.execute("CREATE INDEX IF NOT EXISTS product_sources_product_idx ON product_sources (product_id)");
      await client.execute("PRAGMA foreign_keys = ON");
    } else {
      await addColumn("product_sources", "external_product_id", "TEXT");
      await addColumn("product_sources", "provider_id", "TEXT NOT NULL DEFAULT 'manual'");
      await addColumn("product_sources", "failure_count", "INTEGER NOT NULL DEFAULT 0");
      await addColumn("product_sources", "metadata_json", "TEXT");
    }
  }

  await client.execute(`CREATE TABLE IF NOT EXISTS affiliate_clicks (
    id TEXT PRIMARY KEY NOT NULL,
    user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
    product_id TEXT REFERENCES products(id) ON DELETE SET NULL,
    provider TEXT NOT NULL DEFAULT 'none',
    source TEXT NOT NULL DEFAULT 'product_page',
    destination_url TEXT NOT NULL,
    created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000)
  )`);
  await client.execute("CREATE INDEX IF NOT EXISTS affiliate_clicks_created_idx ON affiliate_clicks (created_at)");
  await client.execute("CREATE INDEX IF NOT EXISTS affiliate_clicks_user_idx ON affiliate_clicks (user_id)");
  await client.execute("CREATE INDEX IF NOT EXISTS affiliate_clicks_provider_idx ON affiliate_clicks (provider)");

  await client.execute("CREATE UNIQUE INDEX IF NOT EXISTS watchlist_items_unique_idx ON watchlist_items (watchlist_id, product_id)");
  await client.execute("CREATE INDEX IF NOT EXISTS watchlist_items_user_idx ON watchlist_items (user_id)");
  await client.execute("CREATE INDEX IF NOT EXISTS products_title_idx ON products (title)");
  await client.execute("CREATE INDEX IF NOT EXISTS products_category_idx ON products (category)");
  await client.execute("CREATE INDEX IF NOT EXISTS price_history_product_idx ON price_history (product_id, observed_at)");

  console.log(`schema upgrade complete: ${url}`);
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("schema upgrade failed", err);
    process.exit(1);
  });

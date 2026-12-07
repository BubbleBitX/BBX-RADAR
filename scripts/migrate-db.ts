/**
 * Applies committed Drizzle migrations (drizzle/ folder) to whichever database
 * DATABASE_URL points at - a local file during development, or a remote
 * Turso/libSQL database in staging/production.
 *
 * Usage:
 *   npm run db:migrate                    # uses DATABASE_URL from the env
 *   DATABASE_URL=libsql://... DATABASE_AUTH_TOKEN=... npm run db:migrate
 *
 * Safe to run repeatedly: Drizzle tracks applied migrations in __drizzle_migrations.
 *
 * Databases built earlier with `drizzle-kit push` already have the tables but no
 * migration bookkeeping, which makes the first migration fail with
 * "table ... already exists". For those databases we record the committed
 * migrations as applied (a baseline) instead of replaying them.
 */
import { readMigrationFiles } from "drizzle-orm/migrator";
import { getDb, getDbClient, migrateDatabase, isRemoteDatabase, resolveDatabaseConfig } from "../src/db/client";

const MIGRATIONS_FOLDER = "drizzle";
const MIGRATIONS_TABLE = "__drizzle_migrations";

/** True when the schema exists but no migration has ever been recorded. */
async function needsBaseline(): Promise<boolean> {
  const client = getDbClient();
  const tables = await client.execute(
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name IN ('users', 'watchlists', 'products')",
  );
  if (tables.rows.length < 3) return false;

  const bookkeeping = await client.execute({
    sql: "SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?",
    args: [MIGRATIONS_TABLE],
  });
  if (bookkeeping.rows.length === 0) return true;

  const applied = await client.execute(`SELECT count(*) AS n FROM ${MIGRATIONS_TABLE}`);
  return Number(applied.rows[0]?.n ?? 0) === 0;
}

/**
 * Records every committed migration as already applied, using exactly the hash
 * and timestamp Drizzle itself would write, so later runs skip them cleanly.
 */
async function baseline() {
  const client = getDbClient();
  const migrations = readMigrationFiles({ migrationsFolder: MIGRATIONS_FOLDER });
  await client.execute(
    `CREATE TABLE IF NOT EXISTS ${MIGRATIONS_TABLE} (id SERIAL PRIMARY KEY, hash text NOT NULL, created_at numeric)`
  );
  for (const migration of migrations) {
    await client.execute({
      sql: `INSERT INTO ${MIGRATIONS_TABLE} (hash, created_at) VALUES (?, ?)`,
      args: [migration.hash, migration.folderMillis],
    });
  }
  return migrations.length;
}

async function main() {
  const { url } = resolveDatabaseConfig();
  const target = isRemoteDatabase(url) ? "remote libSQL/Turso" : "local file";
  const db = getDb();
  console.log(`applying migrations to ${target} database: ${redact(url)}`);

  if (await needsBaseline()) {
    const count = await baseline();
    console.log(`existing schema detected without migration history: baselined ${count} migration(s)`);
  }

  await migrateDatabase(db);
  console.log(`migrations complete: ${redact(url)}`);
}

/** Never print a token; the URL itself is safe but strip any query string credentials. */
function redact(url: string): string {
  const [base] = url.split("?");
  return base;
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("migration failed:", err instanceof Error ? err.message : err);
    process.exit(1);
  });
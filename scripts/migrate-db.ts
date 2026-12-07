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

/**
 * Splits a migration chunk into individual statements, dropping comments.
 * Semicolons inside string literals are rare in generated DDL; this is only
 * used for hosted databases, never for local files.
 */
function splitStatements(chunk: string): string[] {
  const withoutComments = chunk
    .split("\n")
    .filter((line) => !line.trimStart().startsWith("--"))
    .join("\n");
  return withoutComments
    .split(";")
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

/**
 * Applies migrations statement by statement.
 *
 * Remote libSQL/Turso speaks HTTP and rejects a request containing more than one
 * SQL statement (SQL_MANY_STATEMENTS). Drizzle's own migrator submits each
 * migration file as a single statement, so on Turso it fails - and because the
 * bookkeeping table is created first, it can leave a database that looks
 * initialised but has no tables. Splitting on Drizzle's own breakpoint marker
 * and recording the hash ourselves keeps local and hosted in step.
 */
async function migrateStatements() {
  const client = getDbClient();
  const migrations = readMigrationFiles({ migrationsFolder: MIGRATIONS_FOLDER });

  await client.execute(
    `CREATE TABLE IF NOT EXISTS ${MIGRATIONS_TABLE} (id SERIAL PRIMARY KEY, hash text NOT NULL, created_at numeric)`,
  );
  const applied = await client.execute(`SELECT hash FROM ${MIGRATIONS_TABLE}`);
  const done = new Set(applied.rows.map((r) => String(r.hash)));

  let count = 0;
  for (const migration of migrations) {
    if (done.has(migration.hash)) continue;
    // readMigrationFiles splits on the breakpoint marker, but a single entry can
    // still hold several statements (and leading comments), so split on ";" too.
    const statements = migration.sql
      .flatMap((chunk: string) => splitStatements(chunk))
      .filter((s: string) => s.length > 0);
    for (const statement of statements) {
      await client.execute(statement);
    }
    await client.execute({
      sql: `INSERT INTO ${MIGRATIONS_TABLE} (hash, created_at) VALUES (?, ?)`,
      args: [migration.hash, migration.folderMillis],
    });
    count += 1;
  }
  return count;
}

async function main() {
  const { url } = resolveDatabaseConfig();
  const remote = isRemoteDatabase(url);
  const db = getDb();
  console.log(`applying migrations to ${remote ? "remote libSQL/Turso" : "local file"} database: ${redact(url)}`);

  if (await needsBaseline()) {
    const count = await baseline();
    console.log(`existing schema detected without migration history: baselined ${count} migration(s)`);
  }

  // Remote connections need one statement per request; local files handle a whole file.
  const applied = remote ? await migrateStatements() : (await migrateDatabase(db), null);

  const tables = await getDbClient().execute(
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'users'",
  );
  if (tables.rows.length === 0) {
    throw new Error("migrations finished but the schema is missing - the database was not initialised");
  }

  console.log(
    applied === null
      ? `migrations complete: ${redact(url)}`
      : `migrations complete: applied ${applied} migration(s) to ${redact(url)}`,
  );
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
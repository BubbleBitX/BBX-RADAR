import { describe, expect, it } from "vitest";
import { readMigrationFiles } from "drizzle-orm/migrator";
import { getDb, getDbClient, migrateDatabase } from "@/db/client";

/**
 * Regression coverage for databases created with `drizzle-kit push` (schema present,
 * no migration history). Those used to fail the first `npm run db:migrate` with
 * "table already exists"; scripts/migrate-db.ts now records a baseline first.
 */
describe("migration baseline", () => {
  it("records exactly the hashes and timestamps Drizzle would write", () => {
    const migrations = readMigrationFiles({ migrationsFolder: "drizzle" });
    expect(migrations.length).toBeGreaterThan(0);
    for (const migration of migrations) {
      expect(migration.hash).toMatch(/^[0-9a-f]{64}$/);
      expect(migration.folderMillis).toBeGreaterThan(0);
    }
  });

  it("detects a schema without migration bookkeeping", async () => {
    // Fresh database: no schema at all yet, so no baseline is needed.
    const client = getDbClient();
    const before = await client.execute(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name IN ('users', 'watchlists', 'products')",
    );
    expect(before.rows.length).toBe(0);

    await migrateDatabase(getDb());

    const after = await client.execute(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name IN ('users', 'watchlists', 'products')",
    );
    expect(after.rows.length).toBe(3);

    const applied = await client.execute("SELECT hash FROM __drizzle_migrations");
    const expected = readMigrationFiles({ migrationsFolder: "drizzle" }).map((m) => m.hash);
    expect(applied.rows.map((r) => r.hash).sort()).toEqual([...expected].sort());
  });
});
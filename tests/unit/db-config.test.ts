import { describe, expect, it } from "vitest";
import { getDb, isRemoteDatabase, migrateDatabase, resolveDatabaseConfig } from "@/db/client";

describe("database configuration", () => {
  it("treats file: URLs as local and everything else as remote", () => {
    expect(isRemoteDatabase("file:./data/bbx-radar.db")).toBe(false);
    expect(isRemoteDatabase("libsql://bbx.turso.io")).toBe(true);
    expect(isRemoteDatabase("https://bbx.turso.io")).toBe(true);
  });

  it("accepts a local file database without a token", () => {
    const cfg = resolveDatabaseConfig({ DATABASE_URL: "file:./data/x.db" } as unknown as NodeJS.ProcessEnv);
    expect(cfg).toEqual({ url: "file:./data/x.db", authToken: undefined });
  });

  it("accepts a Turso URL together with its token", () => {
    const cfg = resolveDatabaseConfig({
      DATABASE_URL: "libsql://bbx-tracking.turso.io",
      DATABASE_AUTH_TOKEN: "token-value",
    } as unknown as NodeJS.ProcessEnv);
    expect(cfg.url).toBe("libsql://bbx-tracking.turso.io");
    expect(cfg.authToken).toBe("token-value");
  });

  it("fails loudly when a remote database has no token", () => {
    expect(() =>
      resolveDatabaseConfig({ DATABASE_URL: "libsql://bbx-tracking.turso.io", DATABASE_AUTH_TOKEN: "" } as unknown as NodeJS.ProcessEnv),
    ).toThrow(/DATABASE_AUTH_TOKEN is not set/);
  });

  it("rejects unknown URL schemes", () => {
    expect(() =>
      resolveDatabaseConfig({ DATABASE_URL: "mysql://host/db", DATABASE_AUTH_TOKEN: "t" } as unknown as NodeJS.ProcessEnv),
    ).toThrow(/Unsupported DATABASE_URL scheme/);
  });

  it("applies migrations against a throwaway database", async () => {
    // DATABASE_URL is a temp file set by tests/setup/env.ts; this must be idempotent.
    await migrateDatabase(getDb());
    await migrateDatabase(getDb());
    const db = getDb();
    const rows = await db.all<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table'");
    const names = rows.map((r) => r.name);
    expect(names).toContain("users");
    expect(names).toContain("watchlists");
    expect(names).toContain("price_history");
    expect(names).toContain("affiliate_clicks");
  });
});
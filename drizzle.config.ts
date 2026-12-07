import { defineConfig } from "drizzle-kit";

const url = process.env.DATABASE_URL || "file:./data/bbx-radar.db";

export default defineConfig({
  schema: "./src/db/schema/index.ts",
  out: "./drizzle",
  dialect: "sqlite",
  dbCredentials: {
    url,
    // Turso/libSQL remote databases require a token; local files ignore it.
    ...(process.env.DATABASE_AUTH_TOKEN ? { authToken: process.env.DATABASE_AUTH_TOKEN } : {}),
  },
  strict: true,
  verbose: true,
});
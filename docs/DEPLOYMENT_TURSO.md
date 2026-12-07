# Turso (libSQL) database setup

BUBBLEBITX RADAR talks to its database over the libSQL protocol. A local file and a
hosted Turso database are therefore the **same driver, the same schema, and the same
migrations** - moving to Turso changes two environment variables, not code.

Free-tier footprint used by this plan: 5 GB storage, 500M rows read/month,
10M rows written/month, databases never pause on inactivity.

## 1. Create the database

```bash
# one-time install; skip if you already have it
npm i -g turso
turso auth signup            # or: turso auth login

turso db create bbx-radar
turso db show bbx-radar --url        # -> libsql://bbx-radar-<org>.turso.io
turso db tokens create bbx-radar     # -> the DATABASE_AUTH_TOKEN
```

The dashboard at <https://app.turso.tech> exposes the same two values under
**Database -> Connect**. Either way you need exactly two things: the `libsql://` URL
and one auth token.

> Treat the token as a password. Never paste it into a commit, a screenshot, chat, or
> a build log. `scripts/migrate-db.ts` only ever prints the URL with any query string
> removed.

## 2. Point the app at it

Set these on the host (Whop, Vercel, Railway, Fly, or a VPS). Locally, put them in
`.env.local`:

```bash
DATABASE_URL="libsql://bbx-radar-<org>.turso.io"
DATABASE_AUTH_TOKEN="<token from turso db tokens create>"
```

Rules the code enforces at boot (`src/db/client.ts`):

- Only `file:`, `libsql://`, and `https://` URLs are accepted; anything else throws
  `Unsupported DATABASE_URL scheme ...` so a typo cannot silently fall back to a
  local file database.
- A remote URL without `DATABASE_AUTH_TOKEN` throws immediately, rather than failing
  on the first query at runtime.
- `file:` URLs keep working unchanged - tests and offline development keep using a
  throwaway SQLite file.

## 3. Create the schema

```bash
npm run db:migrate     # applies drizzle/ migrations; safe to run repeatedly
npm run db:seed        # plans, integration registry, admin bootstrap; idempotent
# or both at once:
npm run db:bootstrap
```

`db:migrate` handles two database histories correctly:

- **Empty database** - applies every committed migration in order.
- **Schema that already exists but has no migration history** (for example a database
  created earlier with `drizzle-kit push`, including the default local dev file) -
  it records a baseline first, using the exact hashes and timestamps Drizzle itself
  writes, then applies anything newer. Without this the first migration fails with
  `table 'audit_logs' already exists`.

Re-running it is always a no-op, so it is safe in a deploy hook or startup command.

## 4. Verify

```bash
npm run db:migrate        # "migrations complete: libsql://..."
```

Then confirm end to end in the running app:

1. Register a new account and log in - the session cookie must be accepted.
2. A default watchlist ("My Watchlist") appears automatically.
3. Add a product, then create an alert rule for it.
4. Run monitoring - the product reports an observation.
5. A price-below-target rule fires an unread alert; the alert can be marked as read.

## 5. Backups and operations

- `turso db shell bbx-radar` for ad-hoc SQL, `turso db dump bbx-radar > backup.sql`
  for a portable snapshot. Take one before any destructive migration.
- Schema changes belong in `drizzle/` as generated migrations, not as blind pushes
  against production (`npm run db:migrate:kit` runs Drizzle's own migrate CLI with
  the same credentials if you prefer it).
- Rotate tokens with `turso db tokens create` / `turso db tokens revoke`; update the
  host environment variable and restart.

## Caveats worth knowing before you promise anything

- **Cron granularity.** Whop's app scheduler is limited to a 15-minute floor. The
  Free plan's 15-minute refresh matches it exactly; the Elite plan advertises faster
  refreshes that a Whop-hosted scheduler cannot deliver. Use an external scheduler
  (or lower that promise on the pricing page) for anything faster than 15 minutes.
- **Not every host runs Next.js natively.** Whop expects `dist/client` + `dist/server`
  Vite-style output, while Next.js emits `.next/`. Confirm the build layout with the
  host before promising a one-click deploy; a plain Node host runs this repo as-is.
- **No fabricated prices.** Retailer adapters (Amazon, eBay, Shopify) stay disabled
  until authorized; only the demo provider runs locally, and it is explicitly
  labelled as synthetic data everywhere it surfaces.

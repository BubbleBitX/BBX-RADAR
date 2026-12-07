# BUBBLEBITX RADAR — Deployment

## Local development

1. `npm install`
2. `cp .env.example .env.local` and set `AUTH_SECRET`
3. `npm run db:bootstrap` (migrations + idempotent seed; `npm run db:init` also works)
4. `npm run dev`

## Production prerequisites

- Node.js runtime compatible with Next.js 15 (or Cloudflare adapter target)
- Managed database (Turso/libSQL recommended - see [DEPLOYMENT_TURSO.md](./DEPLOYMENT_TURSO.md); D1 requires adapter validation)
- Secret management for all env vars
- Domain + TLS
- Monitoring/log aggregation
- Backup/restore plan for DB

## Environment variables

See `.env.example`. Required for baseline:
- `APP_URL`, `NEXT_PUBLIC_APP_URL`
- `AUTH_SECRET` (long random, unique per env)
- `DATABASE_URL` (+ `DATABASE_AUTH_TOKEN` for Turso)

Required for live integrations (until configured, features remain AWAITING_*):
- Whop: `WHOP_*`, `NEXT_PUBLIC_WHOP_CHECKOUT_URL`
- Discord: `DISCORD_*`
- Email: provider-specific vars

## Build & run

```bash
npm ci
npm run db:bootstrap   # migrations + idempotent seed; safe to re-run on every deploy
npm run build
npm run start
```

## Cloudflare notes

The directive prefers Cloudflare free-tier where practical. This baseline is Next.js/Node-oriented; deploying to Cloudflare requires an explicit adapter decision:

- **Option A**: Next on Cloudflare (OpenNext/Cloudflare adapter) + D1/KV/R2/Queues bindings.
- **Option B**: Next on Node host + Cloudflare for DNS/CDN/WAF; Turso for DB.

Before production on Cloudflare, validate:
- D1 compatibility for Drizzle/libsql schema and migrations
- Cron/Queue wiring for monitoring workers
- Secrets/bindings configuration
- Edge/runtime compatibility for auth and crypto dependencies

## Database migrations

- `npm run db:migrate` applies the committed `drizzle/` migrations to whatever `DATABASE_URL` points at - local file or hosted Turso. It is idempotent, detects a pre-existing `drizzle-kit push` schema and records a baseline before migrating, and is safe in a deploy hook.
- `npm run db:bootstrap` = migrate + seed (plans, integration registry, admin). `npm run db:seed` alone is also idempotent.
- `npm run db:push` remains for fast local schema experiments only. Do not use blind push against production without review; schema changes ship as generated migrations.
- Hosted libSQL/Turso setup, verification steps and free-tier caveats: [DEPLOYMENT_TURSO.md](./DEPLOYMENT_TURSO.md).

## Post-deploy verification

- [ ] `/` loads, branding correct
- [ ] Register/login/logout works
- [ ] Protected routes redirect unauthenticated users
- [ ] Admin access restricted to admin role
- [ ] Integration registry visible to admin
- [ ] DB reads/writes succeed
- [ ] Logs show no secret leakage
- [ ] Backup configured
- [ ] Health/monitoring endpoint or checks in place (to be added)
- [ ] `npm run db:migrate` reports `migrations complete` against the production database
- [ ] Alert lifecycle verified live: rule fires -> alert shown unread -> marked read
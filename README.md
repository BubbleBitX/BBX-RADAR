# BUBBLEBITX RADAR

**BUBBLEBITX RADAR** is a retail intelligence and automated deal-monitoring SaaS product by **BUBBLEBITX**.

This repository contains the complete customer-facing product loop — register, sign in, choose a workspace, create a
watchlist, track a product, define an alert rule, run monitoring, record an observation, detect a change, generate an
alert, and mark it read. Shopping and Reseller workspaces share the same monitoring engine, observations, and alerts.

## Core customer workflow (implemented)

- **Auth**: email/password registration with automatic default watchlist, login, hashed session tokens, logout,
  middleware-protected dashboard and admin areas.
- **Workspaces**: Shopping and Reseller modes. The mode changes navigation and priorities only; watchlists, products,
  observations, alerts, and rules are shared. Switch from the sidebar or Settings.
- **Watchlists**: create, rename, describe, set default, delete, move products between lists.
- **Tracking**: add a product manually; pause/resume monitoring per item; edit notes, target price, priority, and
  notification preferences; remove tracking.
- **Screens**: Overview, Discover (catalog search + demo fixtures), My Tracking, Price Intelligence (real observation
  trends and sparklines), Opportunities (target hits, biggest recorded drops, restocks), Watchlists, Alerts, Billing,
  Settings, and per-product detail.
- **Alert rules**: price below a target, percent drop, any drop, back in stock, availability change. Channels and
  cooldowns are stored per rule; deliveries are recorded honestly as `queued` or `skipped`.
- **Monitoring engine**: one provider-based engine used by the API route and worker. Each run creates a `job_runs`
  record with counts and failure classes, records observations, evaluates rules, and de-duplicates alerts inside the
  rule cooldown window.
- **Reseller tools**: margin calculator (purchase, resale, shipping, taxes, commission, other costs) with explicit
  missing-input handling — no invented numbers.
- **Monetization plumbing**: plan entitlements, tracked outbound affiliate links (`/go/[productId]`), click logging,
  and an admin revenue model at `/admin/revenue`. Commission figures are labelled estimates; no conversion is faked.
  See [docs/MONETIZATION.md](docs/MONETIZATION.md).

## Data honesty and source status

- **Demo provider** is the only functional automatic source in this repository. Demo fixtures are deterministic and
  always labelled as simulated data in the UI. They are not live retailer data.
- **Provider failure is never an observation.** A failed check increments the source failure count and surfaces the
  error; it never writes an out-of-stock observation or a fake price.
- **Availability normalization** maps unknown provider states to `unknown`, never to `out_of_stock`.
- **JSON endpoint provider** is disabled unless `MONITORING_ALLOWED_HOSTS` is configured, and its SSRF guard rejects
  localhost, private ranges, link-local addresses, and non-HTTP protocols.
- **Amazon, eBay, and Shopify adapters remain disabled.** Enabling a live source requires a permitted, compliant data
  path and credentials.

## What still requires external action

- **Live retailer adapters**: only the demo, manual, and allowlisted JSON endpoint providers are enabled. Compliant
  retailer APIs/feeds need credentials, terms review, and rate-limit configuration.
- **Whop/Stripe billing**: schema, plans, entitlements, and UI exist; live checkout and webhooks need provider setup.
- **Email and Discord delivery**: rules and delivery rows exist; sending requires `RESEND_API_KEY`/SMTP or Discord
  credentials. Unconfigured channels are reported as skipped, not silently dropped.
- **Password reset, email verification, MFA**: schema hooks exist; the flows are not complete.
- **Production hardening**: secrets, backups, scheduled worker hosting, and observability must be configured for the
  deployment target.

See [docs/REAL_WORLD_GAPS.md](docs/REAL_WORLD_GAPS.md) and [docs/INTEGRATIONS.md](docs/INTEGRATIONS.md).

## Quick start (local dev)

```bash
# 1. Install
npm install

# 2. Configure env
cp .env.example .env.local
# Edit .env.local - set AUTH_SECRET to a long random value

# 3. Initialize/upgrade DB and seed plans/admin/integrations
npm run db:init

# 4. Run dev server
npm run dev
```

Open http://localhost:3000. Register an account, open **Discover**, add a demo fixture, create an alert rule, and run
**Check now** twice to see a recorded change and an alert.

Default seeded admin (change in production): `admin@bubblebitx.local` / `ChangeMe123!` (from env).

## Verification

```bash
npm run typecheck   # tsc --noEmit
npm run lint        # eslint src tests scripts
npm run test        # 28 unit + integration tests
npm run build       # production build
npm run db:init     # idempotent schema upgrade + seed
```

The integration suite runs against a throwaway SQLite database created per test file, applies the real Drizzle
migrations, and exercises register/login, watchlist CRUD, tracking, rule creation, monitoring, change detection, alert
de-duplication, mark-as-read, cross-user isolation, entitlement limits, SSRF rejection, and provider-failure handling.

## Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Start Next.js dev server |
| `npm run build` | Production build |
| `npm run start` | Start production server |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript check |
| `npm run test` | Vitest unit + integration tests |
| `npm run db:upgrade` | Idempotent schema upgrade for existing DBs |
| `npm run db:seed` | Seed plans/admin/integrations |
| `npm run db:init` | Upgrade + seed |
| `npm run db:generate` | Generate Drizzle migrations |
| `npm run db:seed:demo` | Add one labelled demo fixture for the first user |
| `npm run worker` | Monitoring worker entrypoint |

## Project structure

```
src/
  app/                  # Next.js App Router pages and API routes
    api/auth/           # Auth endpoints
    api/watchlists/     # Watchlist and tracking endpoints
    api/alert-rules/    # Rule CRUD
    api/alerts/         # Alert feed and read state
    api/monitoring/     # Run/status endpoints
    dashboard/          # Customer screens
    admin/              # Admin screens
  components/           # Shared UI (shell, switcher, sparkline, buttons)
  db/
    schema/             # Drizzle schema (domain-split)
    client.ts           # DB client
    seed.ts             # Seed data
  lib/
    monitoring/         # Provider contract + engine
    alerts/             # Rule evaluation + alert creation/delivery
    margin.ts           # Reseller margin calculation
  workers/              # Background worker/scheduler
drizzle/                # Generated SQL migrations
scripts/                # DB upgrade and demo seed
tests/                  # Unit + integration tests
docs/                   # Architecture, integrations, deployment, gaps
```

## Security notes

- Passwords hashed with bcryptjs.
- Sessions are random tokens stored hashed in DB; cookie is httpOnly/sameSite=lax/secure in production.
- Every customer query is scoped by the session user; cross-user access returns 404.
- External URLs are validated before fetch (protocol, host allowlist, private-range rejection, redirects disabled).
- Integration credentials are env-managed; the integration registry never exposes secrets.

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Integrations](docs/INTEGRATIONS.md)
- [Deployment](docs/DEPLOYMENT.md)
- [Launch Checklist](docs/LAUNCH_CHECKLIST.md)
- [Monetization Model](docs/MONETIZATION.md)
- [Real-World Gaps](docs/REAL_WORLD_GAPS.md)
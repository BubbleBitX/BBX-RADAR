# BUBBLEBITX RADAR — Architecture

## Overview

BUBBLEBITX RADAR is a modular SaaS application for retail intelligence and automated deal monitoring. The baseline uses a single Next.js application with server-side API routes, Drizzle ORM, and a separable worker process for background monitoring.

## Stack (baseline)

| Layer | Choice | Notes |
|---|---|---|
| Frontend | Next.js 15 App Router, React 19, Tailwind CSS | Server components by default; client components for interactive forms |
| API | Next.js Route Handlers (`src/app/api`) | Server-side validation with Zod |
| DB | SQLite/libsql via Drizzle ORM | Local dev uses file DB; production can target Turso/libsql or be adapted to D1 |
| Auth | Custom session auth (bcryptjs + hashed session tokens) | Cookie-based, server-validated |
| Workers | Node/tsx worker process (`src/workers`) | Production target: Cloudflare Queues/Cron or dedicated worker |
| Integrations | Adapter/registry pattern (`integrationConfigs` table + env-driven status) | Explicit status model; no fake-connected state |

## Domain modules

- **Identity/Auth**: users, sessions, password reset tokens (schema present), role-based guards.
- **Plans/Entitlements**: plans, plan_entitlements, subscriptions, usage_records. Entitlements are server-readable; enforcement middleware/guards should be applied to all gated actions.
- **Retail Intelligence**: retailers, products, price_observations. Retailer source type and permission notes are first-class fields.
- **Watchlists**: watchlists, watchlist_items with per-item alert preferences and target price.
- **Alerts/Notifications**: alert_rules, alerts, notification_deliveries. Dedupe key and delivery status are modeled.
- **Integrations**: integration_configs, discord_accounts, webhook_events. Registry tracks status, env vars, manual actions, health.
- **Operations**: job_runs, audit_logs, system_settings, support_requests.

## Data flow (target)

1. **Retailer adapter** fetches product/price/availability through a compliant source.
2. **Observation service** writes `price_observations` and updates `products` current state.
3. **Rule engine** evaluates watchlist/alert rules against changes.
4. **Alert service** creates deduped `alerts` and `notification_deliveries`.
5. **Delivery workers** send Discord/dashboard/email notifications; update delivery status.
6. **UI/API** exposes dashboard, history, and admin operations with server-side entitlement checks.

## Security boundaries

- All auth/role checks are server-side (`src/lib/guards.ts`, `src/lib/auth-server.ts`).
- Session tokens are random; only hashes stored in DB.
- Secrets are env vars only; never returned by integration registry API/UI.
- Webhook handlers must verify signatures and enforce idempotency (`webhook_events` table).
- Admin actions should be audit-logged (`audit_logs`).

## Deployment shape

- **Web app**: Next.js deployment (Vercel/Node) or Cloudflare-adapted deployment.
- **DB**: Turso/libsql or Cloudflare D1 (adapter/migration alignment required for D1).
- **Workers**: separate process or Cloudflare Cron/Queues.
- **Secrets**: platform secret manager / env vars.

## Known architectural gaps

- Entitlement enforcement is modeled but not fully enforced across all resource-creation endpoints.
- Retailer adapters, queue-backed jobs, dedupe/rate limiting, and notification delivery pipelines are not fully implemented.
- Audit logging is schema-ready but not consistently emitted by all actions.
- Multi-region data residency and advanced observability are not implemented.

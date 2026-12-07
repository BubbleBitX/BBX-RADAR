# BUBBLEBITX RADAR — Integrations

This document is the source-of-truth for integration state. Statuses are honest: no integration is marked CONNECTED without real credentials, configuration, and verification.

## Status model

| Status | Meaning |
|---|---|
| NOT_IMPLEMENTED | No working code path |
| IMPLEMENTED | Code exists, not configured/verified in target env |
| AWAITING_CREDENTIALS | Needs API keys/secrets/tokens |
| AWAITING_AUTHORIZATION | Needs user/admin OAuth or permission grant |
| AWAITING_PROVIDER_APPROVAL | Needs provider review/approval |
| CONFIGURED | Credentials/config present, not fully verified |
| CONNECTED | Verified working in current environment |
| DEGRADED | Partially working; failures or limits observed |
| FAILED | Configured but currently broken |
| DISABLED | Intentionally off |

## Integration registry

### Whop
- **Purpose**: Subscriptions, memberships, billing webhooks, entitlement sync.
- **Status**: IMPLEMENTED (code/registry baseline), **AWAITING_CREDENTIALS** for live operation.
- **Required env vars**: `WHOP_API_KEY`, `WHOP_WEBHOOK_SECRET`, `WHOP_APP_ID`, `WHOP_COMPANY_ID`, `WHOP_CLIENT_ID`, `WHOP_CLIENT_SECRET`, `NEXT_PUBLIC_WHOP_CHECKOUT_URL`
- **Registration**: https://whop.com/dashboard/developer/
- **Manual actions**: Create Whop app; configure products/plans; set webhook endpoint; provide credentials; verify signature validation and idempotent webhook processing.
- **Webhook security**: Signature verification required; raw body preserved; events stored in `webhook_events`; dedupe by provider+event id.

### Discord
- **Purpose**: Bot notifications, OAuth account linking, channel/guild delivery.
- **Status**: IMPLEMENTED (registry baseline), **AWAITING_CREDENTIALS / AWAITING_AUTHORIZATION** for live operation.
- **Required env vars**: `DISCORD_BOT_TOKEN`, `DISCORD_CLIENT_ID`, `DISCORD_CLIENT_SECRET`, `DISCORD_REDIRECT_URI`
- **Registration**: https://discord.com/developers/applications
- **Manual actions**: Create app/bot; configure OAuth redirect; set bot permissions/scopes; invite bot to guild; authorize user linking; verify message delivery and revocation.

### Email
- **Purpose**: Transactional email (password reset, verification, notifications).
- **Status**: IMPLEMENTED (registry baseline), **AWAITING_CREDENTIALS**.
- **Required env vars**: `EMAIL_PROVIDER`, `EMAIL_FROM`, `SMTP_*` or `RESEND_API_KEY`
- **Manual actions**: Choose provider; verify sender/domain; configure credentials; implement/test templates.

### Cloudflare
- **Purpose**: Deployment target (Pages/Workers/D1/KV/R2/Queues as needed).
- **Status**: IMPLEMENTED (registry baseline), **AWAITING_AUTHORIZATION** for production.
- **Required env vars**: deployment-specific (`CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN`, D1/KV bindings as used)
- **Manual actions**: Authorize account; create resources; bind DB/storage/queues; configure secrets; run migrations; verify production health.

## Retailer data sources

Retailer adapters must follow a **compliant-source-only** policy:
- Prefer official APIs, affiliate feeds, approved integrations, or explicitly permitted endpoints.
- Do not bypass bot protections, CAPTCHAs, paywalls, or access controls.
- Record source type, auth, rate-limit notes, permission notes, and health in `retailers`.
- If no compliant source is available, mark retailer as unavailable and document the gap.

## Integration verification checklist

Before marking CONNECTED:
- [ ] Credentials configured in secret manager/env
- [ ] Auth/connectivity test passes
- [ ] Webhook signature verification passes (if applicable)
- [ ] Idempotency/dedupe verified (if applicable)
- [ ] Failure mode logged and visible in admin
- [ ] Audit log entry written
- [ ] Docs updated

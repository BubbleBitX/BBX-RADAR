# BUBBLEBITX RADAR — Real-World Gaps

This repository now contains a working, tested customer product loop (register → workspace → watchlist → track →
rule → monitoring run → observation → change → alert → read). It is **not** commercially complete: revenue, live
retailer data, and outbound notifications depend on external accounts, approvals, and fees listed below.

## External credentials / approvals required

| Item | Status | What is needed | Cost reality |
|---|---|---|---|
| Whop billing | AWAITING_CREDENTIALS | Create/configure Whop app, plans, webhook endpoint, secrets; verify signatures and subscription sync | Whop charges platform/transaction fees; not free |
| Discord bot/OAuth | AWAITING_CREDENTIALS | Create app/bot, OAuth redirect/scopes, invite bot, verify delivery | Discord API is free; you pay for bot hosting |
| Email provider | AWAITING_CREDENTIALS | Choose provider, verify sender/domain, configure SMTP or Resend key | Free tiers exist (e.g. Resend ~3k/month); limits apply |
| Cloudflare production | AWAITING_AUTHORIZATION | Account/resources, bindings, secrets, deploy, verify | Free tier available; paid plan for production Workers limits |
| Retailer data sources | NOT_IMPLEMENTED / AWAITING_PROVIDER_APPROVAL | Compliant API/feed per retailer, adapter, rate limits, parsing, tests | APIs are usually free but eligibility-gated (see below) |

### Retailer API eligibility (not implemented here)

- **Amazon Product Advertising API**: free, but requires an approved Amazon Associates account and qualifying sales.
- **eBay APIs**: free developer access with rate limits; selling fees only apply if you sell.
- **Shopify**: Admin API needs a Shopify store (paid subscription) and an installed app; Storefront API needs a store too.
- None of these adapters exist in this repo. Amazon, eBay, and Shopify remain disabled until a compliant, approved
  data path is implemented and verified.

## Product gaps that remain
- **Live retailer adapters**: only demo, manual, and allowlisted JSON endpoint providers are functional. Each new
  retailer needs a compliant source, adapter, rate limiting, normalization, failure handling, and tests.
- **Scheduled monitoring**: the engine, run endpoint, job records, and worker entrypoint exist, but no hosted cron/queue
  is provisioned. Runs happen when triggered (UI button, API, or worker invocation).
- **Outbound delivery**: email is fully wired (Resend or SMTP) with retries and honest `sent`/`failed`/`skipped`
  statuses plus one-click mark-as-read links; it reports `skipped` until credentials are set. Discord has no send path
  yet and stays recorded as `skipped`/`queued`. No dead-letter replay or delivery dashboard yet.
- **Entitlements**: plan limits are enforced on watchlist/product creation; daily alert caps and per-rule limits are not
  fully enforced across every write path.
- **Admin**: read-only views exist for users, products, jobs, alerts, and integrations. Editing, impersonation, and
  support workflows are missing.
- **Auth hardening**: password reset and email verification are implemented (single-use hashed reset tokens, signed
  verification links, sessions revoked on password change). Still missing: MFA, login rate limiting/account lockout,
  CSRF tokens, and an audit-log viewer.
- **Billing lifecycle**: plans, subscriptions, and entitlement records exist; checkout, webhooks, dunning, cancellation,
  grace periods, and tax handling depend on Whop configuration.
- **Observability**: no structured log pipeline, error tracking, metrics, uptime checks, or paging.
- **Scale**: SQLite/libSQL is appropriate for launch; multi-region or high-volume deployments need a managed database,
  queue, and worker fleet.

## Compliance / legal / operational

- Terms, Privacy Policy, refund/cancellation policy, and support SLA need legal/product review.
- Data retention/deletion/export policies need definition and implementation.
- Retailer terms-of-service review is required per source before enabling monitoring.
- Payment/tax handling depends on Whop/provider configuration and jurisdiction.
- Demo data must stay labelled as simulated; it is never evidence of a real retailer price.

## Recommended next milestones

1. **M1 Monetisation**: Whop checkout + signed webhooks + entitlement sync + cancellation/grace.
2. **M2 Notifications**: email delivery is done; remaining is Discord delivery and a delivery dashboard.
3. **M3 First live source**: one approved retailer API/feed, adapter, rate limits, and parsing tests.
4. **M4 Scheduling**: hosted cron/queue, run locking, backoff, and failure alerting.
5. **M5 Hardening**: rate limiting, CSRF, audit-log viewer, email-provider verification, backups.
6. **M6 Launch**: security review, staging, load test, smoke tests, rollback plan.

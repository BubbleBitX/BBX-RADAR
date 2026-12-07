# BUBBLEBITX RADAR — Launch Checklist

Status legend: `[x]` done in baseline, `[ ]` pending, `[!]` requires manual/external action.

## Product & UX
- [x] BUBBLEBITX RADAR branding on core pages
- [x] Landing, pricing, auth, dashboard shell
- [ ] Full onboarding flow
- [ ] Full settings/profile/support/notification preference UX
- [ ] Mobile QA pass on all pages
- [ ] Accessibility pass (keyboard, contrast, labels, focus)

## Auth & Security
- [x] Password hashing (bcrypt)
- [x] Server-side session validation
- [x] Protected route middleware
- [x] Email verification (signed expiring link, resend from settings; send is skipped until a provider is set)
- [x] Password reset flow (hashed single-use tokens, supersede on reissue, sessions revoked)
- [ ] Rate limiting / brute-force protection (reset + login endpoints are the priority)
- [ ] CSRF strategy for state-changing forms/endpoints where needed
- [x] Audit logging on auth-sensitive actions (reset requested/completed, email verified)
- [ ] Audit log viewer in admin
- [ ] Secret rotation procedure

## Plans & Billing
- [x] Plan/entitlement schema + seeded plans
- [x] Billing page with plan display
- [!] Whop app configured, credentials set, checkout URL set
- [!] Whop webhook signature verification tested end-to-end
- [ ] Entitlement enforcement on all gated actions
- [ ] Upgrade/downgrade/cancel/grace-period handling
- [ ] Customer subscription status sync from Whop webhooks

## Monitoring & Alerts
- [x] Product/observation/watchlist/alert schema
- [x] Worker scheduler skeleton
- [ ] Compliant retailer adapters
- [ ] Observation ingestion + dedupe
- [ ] Alert rule evaluation engine
- [x] Notification delivery pipeline with retries (email); dead-letter replay still pending
- [ ] Discord delivery verified
- [ ] Email delivery verified (code done: Resend/SMTP + retries + mark-as-read link; needs a real provider key
      and verified sender, then send one alert to a real inbox)

## Admin & Operations
- [x] Admin overview
- [x] Integration registry UI
- [ ] Admin CRUD for users/plans/retailers/products/alerts/jobs
- [ ] Audit log viewer
- [ ] Support request management
- [ ] Health checks / readiness endpoint
- [ ] Structured logging and error monitoring
- [ ] Backup/restore tested

## Integrations
- [!] Whop: AWAITING_CREDENTIALS
- [!] Discord: AWAITING_CREDENTIALS / AWAITING_AUTHORIZATION
- [!] Email: AWAITING_CREDENTIALS
- [!] Cloudflare production resources: AWAITING_AUTHORIZATION

## QA & Release
- [ ] Unit tests for critical services (auth, entitlements, dedupe, webhooks)
- [ ] Integration tests for API routes
- [ ] E2E tests for auth/onboarding/billing/watchlist flows
- [ ] Build + lint + typecheck in CI
- [ ] Staging smoke test
- [ ] Production rollout/rollback plan

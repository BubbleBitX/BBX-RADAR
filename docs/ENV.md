# Environment Variables

All variables are declared and validated in `src/lib/env.ts` using Zod. Validation runs once,
at first access, and a malformed value fails loudly instead of falling back to a default.

Copy `.env.example` to `.env.local` for local work. Never commit `.env.local`.

## Required in production

| Variable | Description |
| --- | --- |
| `APP_URL` | Public base URL. Used to build links in emails and redirects. |
| `NEXT_PUBLIC_APP_URL` | Same value, exposed to the browser. |
| `AUTH_SECRET` | Signing key for verification tokens. Minimum 16 chars; use 32+ random bytes. |
| `DATABASE_URL` | `file:./data/bbx-radar.db` locally, or `libsql://...turso.io` hosted. |
| `DATABASE_AUTH_TOKEN` | Required whenever `DATABASE_URL` is remote. Absence is a hard error. |

`AUTH_SECRET` and `DATABASE_AUTH_TOKEN` have no production-safe fallback. Generate the secret with
`openssl rand -base64 32` and use a different value per environment.

## Application

| Variable | Default | Description |
| --- | --- | --- |
| `NODE_ENV` | `development` | `development`, `test`, or `production`. |
| `APP_NAME` | `BUBBLEBITX RADAR` | Internal display name. |
| `NEXT_PUBLIC_APP_NAME` | `BUBBLEBITX RADAR` | Browser-facing name. |
| `LOG_LEVEL` | `info` | Reserved for structured logging. |

## Sessions

| Variable | Default | Description |
| --- | --- | --- |
| `SESSION_COOKIE_NAME` | `bbx_radar_session` | Cookie name. |
| `SESSION_TTL_DAYS` | `30` | Session lifetime. |

## Account security

| Variable | Default | Description |
| --- | --- | --- |
| `PASSWORD_RESET_TTL_MINUTES` | `60` | Reset link lifetime. |
| `EMAIL_VERIFICATION_TTL_HOURS` | `24` | Confirmation link lifetime. |
| `AUTH_ALLOW_UNVERIFIED_LOGIN` | `true` | `false` blocks sign-in until the email is confirmed. |

## Email delivery

Resend is preferred when both providers are present; `EMAIL_PROVIDER` overrides the choice.

| Variable | Default | Description |
| --- | --- | --- |
| `EMAIL_PROVIDER` | auto | `resend` or `smtp`. |
| `EMAIL_FROM` | unset | Sender, e.g. `RADAR <alerts@mail.example.com>`. Must be a verified domain. |
| `RESEND_API_KEY` | empty | Resend API key. |
| `SMTP_HOST` / `SMTP_PORT` | empty | SMTP server. |
| `SMTP_USER` / `SMTP_PASS` | empty | SMTP credentials. |
| `EMAIL_DELIVERY_MAX_ATTEMPTS` | `3` | Retries before a delivery is marked `failed`. |
| `EMAIL_DELIVERY_TIMEOUT_MS` | `10000` | Per-attempt timeout. |
| `ALERT_ACTION_TOKEN_TTL_DAYS` | `30` | Lifetime of the one-click mark-as-read link. |

With no provider configured, email deliveries are recorded as `skipped` and nothing is sent.
The admin settings page shows the resolved provider and whether it is ready.

## Monitoring

| Variable | Default | Description |
| --- | --- | --- |
| `MONITORING_ENABLED` | `true` | Master switch. `false` disables cycles entirely. |
| `MONITORING_DEFAULT_INTERVAL_MINUTES` | `15` | Default rule interval. |
| `MONITORING_MAX_CONCURRENCY` | `5` | Parallel product checks per cycle. |
| `ALERT_DEDUPE_WINDOW_MINUTES` | `60` | Suppresses duplicate alerts for the same condition. |

## Billing (Whop)

| Variable | Default | Description |
| --- | --- | --- |
| `WHOP_API_KEY` | empty | Whop API key. |
| `WHOP_WEBHOOK_SECRET` | empty | Signing secret for webhook verification. |
| `WHOP_APP_ID` | empty | Whop app identifier. |
| `WHOP_COMPANY_ID` | empty | Whop company identifier. |
| `WHOP_CLIENT_ID` / `WHOP_CLIENT_SECRET` | empty | OAuth client credentials. |
| `NEXT_PUBLIC_WHOP_CHECKOUT_URL` | empty | Default checkout link rendered on the billing page. |

Whop checkout and webhook handling are **not yet implemented**. These variables configure
display state only; browsers are sent to the checkout URL, and subscriptions are not synced back.

## Discord

| Variable | Default | Description |
| --- | --- | --- |
| `DISCORD_BOT_TOKEN` | empty | Bot token for sending alerts. |
| `DISCORD_CLIENT_ID` / `DISCORD_CLIENT_SECRET` | empty | OAuth credentials. |
| `DISCORD_REDIRECT_URI` | empty | OAuth redirect. |

Without a bot token, Discord deliveries are recorded as `skipped` rather than pretended.

## Admin bootstrap

| Variable | Default | Description |
| --- | --- | --- |
| `ADMIN_EMAIL` | `admin@bubblebitx.local` | Created by `npm run db:seed`. |
| `ADMIN_PASSWORD` | `ChangeMe123!` | Change this before deploying anything public. |

## Affiliate tracking

| Variable | Default | Description |
| --- | --- | --- |
| `AFFILIATE_AMAZON_TAG` | empty | Amazon associate tag. |
| `AFFILIATE_EBAY_CAMPAIGN_ID` | empty | eBay campaign ID. |
| `AFFILIATE_CLICK_TRACKING` | `on` | `off` disables outbound click recording. |

Click counts are the only first-hand revenue metric, because they come from your own redirect
handler. Any revenue figure imported from an affiliate dashboard is third-party and labelled
as such in the admin revenue view.

## Hosting notes

- **Vercel**: variables are snapshotted per deployment. Changing a value requires a redeploy.
- **Turso**: `DATABASE_URL` must use the `libsql://` scheme, not `https://libsql-...`. Both are
  accepted, but the token requirement applies to either.
- **Local**: a bare Windows path is rejected by libSQL. Use `file:./data/bbx-radar.db`.

# API Reference

Every route lives under `src/app/api/` and speaks JSON.

## Response envelope

All endpoints return one of two shapes. Never assume the body is the payload itself.

**Success**

```json
{ "ok": true, "data": { } }
```

**Failure**

```json
{ "ok": false, "error": { "message": "Human readable", "details": { } } }
```

`details` carries Zod field errors on validation failures (`422`) and is otherwise absent.

## Status codes

| Code | Meaning |
| --- | --- |
| `200` | Success |
| `201` | Created (register, watchlist, product) |
| `400` | Bad request / invalid or expired token |
| `401` | No valid session |
| `403` | Authenticated but not permitted (admin-only, inactive account) |
| `404` | Not found, or not owned by the caller |
| `410` | Confirmation link expired |
| `422` | Validation error (`details` holds field errors) |
| `500` | Unhandled server error (logged, never leaks internals) |

## Authentication

Sessions are httpOnly cookies named by `SESSION_COOKIE_NAME` (default `bbx_radar_session`).
The cookie holds a random token; only its SHA-256 hash is stored in the database.
Routes marked **auth** require a live session (not revoked, not expired, account `active`).
There is no bearer-token API for third parties yet.

## Endpoints

### Auth

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register` | public | Create account, default watchlist, and session |
| `POST` | `/api/auth/login` | public | Verify password, issue session |
| `POST` `GET` | `/api/auth/logout` | public | Revoke current session |
| `GET` | `/api/auth/me` | auth | Current user |
| `POST` | `/api/auth/forgot-password` | public | Send a reset link |
| `POST` | `/api/auth/reset-password` | public | Consume reset token, set password |
| `POST` | `/api/auth/verify-email` | public | Confirm an address with a signed token |
| `POST` | `/api/auth/verify-email/resend` | auth | Re-send confirmation for the caller |

`POST /api/auth/forgot-password` returns the **same** response for known and unknown addresses.
The only difference is that an unknown address never produces a usable link. This is deliberate:
differing responses would let anyone enumerate your customer list.

`POST /api/auth/reset-password` revokes every existing session for the account on success.

### Workspaces & account

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` `PATCH` | `/api/user/preferences` | auth | Workspace mode (`shopping` / `reseller`) |

### Watchlists

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` `POST` | `/api/watchlists` | auth | List / create |
| `GET` `PATCH` `DELETE` | `/api/watchlists/[id]` | auth | Read / rename / delete |
| `GET` `POST` | `/api/watchlists/[id]/items` | auth | List / add a product |
| `PATCH` `DELETE` | `/api/watchlists/[id]/items/[itemId]` | auth | Update / remove an item |

All watchlist routes are scoped to the caller. Another user's ID returns `404`, not `403`,
so the API does not confirm that someone else's watchlist exists.

### Products

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` `POST` | `/api/products` | auth | List / create a tracked product |
| `GET` `PATCH` `DELETE` | `/api/products/[id]` | auth | Read / update / delete |

Products are resolved through registered adapters. Amazon, eBay, and Shopify are present but
**disabled** until retailer authorization exists, so only the demo provider returns data.
No endpoint invents a price: if no adapter can resolve a product, the request fails honestly.

### Monitoring & alerts

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` `POST` | `/api/alert-rules` | auth | List / create a rule |
| `PATCH` `DELETE` | `/api/alert-rules/[id]` | auth | Update / delete a rule |
| `GET` | `/api/alerts` | auth | Alerts plus `unreadCount` |
| `PATCH` | `/api/alerts/[id]` | auth | Mark one read |
| `POST` | `/api/alerts/read-all` | auth | Mark all read |
| `GET` `POST` | `/api/alerts/[id]/read-by-token` | public | One-click mark-as-read from an email |
| `POST` | `/api/monitoring/run` | auth | Execute a monitoring cycle |
| `GET` | `/api/monitoring/status` | auth | Last run state |

`read-by-token` is intentionally public: it is the link inside an alert email, so the recipient
does not have to sign in first. The token is single-purpose, scoped to one alert ID, expiring after
`ALERT_ACTION_TOKEN_TTL_DAYS`, and stored only as a hash. `GET` renders a confirmation page and
marks nothing when the token is invalid or already used; `POST` returns `400` instead.

### Operations

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/health` | public | Liveness. Does not touch the database. |
| `GET` | `/api/ready` | public | Readiness, including database and integration status |

`/api/ready` is safe to expose publicly: it reports whether components are configured, never
their values, and never returns a credential.

## Emailing a customer

Alert emails are sent by `deliverAlert()` in `src/lib/alerts/engine.ts`. Delivery state is recorded
in `notification_deliveries` and is only marked `sent` once the provider accepts the message.
If no provider is configured the row is `skipped`; if the provider rejects it the row is `failed`
after retries. The system never reports a delivery that did not happen.

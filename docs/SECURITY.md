# Security Model

This document states what is enforced in code today, and what is not yet implemented.
Anything listed under *Not yet implemented* should be treated as absent, not as weak.

## Threats this design targets

1. Account takeover via stolen or replayed credentials.
2. Cross-tenant data access (one customer reading another's watchlists).
3. Server-side request forgery through retailer URL handling.
4. Secret leakage through logs, error messages, or the repository.
5. Fabricated data presented as real market information.

## Authentication

**Passwords** are hashed with bcrypt at 12 rounds. Plaintext is never stored, logged, or returned.
Hash comparison uses the library's constant-time check.

**Sessions** are opaque 32-byte random tokens. Only the SHA-256 hash is persisted, so a database
leak does not yield usable cookies. Cookies are `httpOnly` and server-issued, so they cannot be
read by JavaScript or forged without the raw token.

Sessions are validated server-side on every protected request: the row must exist, be unrevoked,
be unexpired, and belong to an account whose status is `active`. A deactivated account loses access
immediately, without waiting for cookie expiry.

`src/middleware.ts` performs a cheap cookie-presence check to redirect anonymous visitors early.
This is a **convenience** layer, not a security boundary. Authorisation is always re-checked in the
route handler or server component.

## Password reset

- 32 random bytes, single-use, exposed to the user only through email.
- Stored as a SHA-256 hash; the raw token never touches the database.
- Expires after `PASSWORD_RESET_TTL_MINUTES` (default 60 minutes).
- Requesting a new link invalidates every prior outstanding link for that account.
- On success, **all sessions are revoked** and a notice email is sent. A stolen browser session
  cannot survive a password reset.
- Reusing the current password is rejected, which catches stale links and typos.

**Anti-enumeration**: the forgot-password endpoint returns byte-identical responses for known and
unknown addresses. The only observable difference is that an unknown address never yields a working
link. Without this, the endpoint would be a customer-list oracle.

In non-production environments only, when no mail provider is configured, the reset link is returned
in the response body so the flow remains testable locally. That branch is gated on `NODE_ENV` and
is unreachable in production.

## Email verification

Tokens are stateless: `<expiry>.<userId>.<signature>`, where the signature is
`sha256(userId:expiry:AUTH_SECRET)`, compared in constant time.

Because nothing is stored, the public verify endpoint cannot be used to probe which accounts exist.
A forged signature is rejected before any database read. Expired links return `410` distinctly from
invalid ones (`400`) so support can give accurate guidance.

Verification is a nudge by default. Set `AUTH_ALLOW_UNVERIFIED_LOGIN=false` to enforce it.

## Authorisation

Every watchlist, product, and alert query is filtered by the owning user ID in the SQL predicate,
not after the fact in application code. Requesting another user's record returns `404` rather than
`403`, so the API does not confirm that the resource exists.

Admin routes require `role === 'admin'` and redirect non-admins rather than rendering an empty page.

## Outbound requests (SSRF)

Product URLs are never fetched freely. Resolution goes through a fixed adapter registry keyed by
retailer domain. A URL whose host is not in the registry is rejected before any network call.
Adapters for Amazon, eBay, and Shopify are present but **disabled** until written authorisation
exists, so no request can reach them at all.

This means the server cannot be induced to fetch an internal address such as `169.254.169.254` or
`localhost`, because the adapter decides the destination, not the caller.

## Secrets

- `.env.local` is gitignored; only `.env.example` is committed and it contains no values.
- Provider errors are passed through `redactSecrets()` before logging, stripping `re_`, `sk_`, and
  `key_` patterns plus any configured secret values. This was added after a provider error body
  echoed part of a live API key.
- The `/api/ready` endpoint reports *whether* integrations are configured, never their values.

## Honesty controls

These are security-adjacent: misleading data is a form of harm in a price-tracking product.

- A price is only recorded when an adapter actually returned it. Nothing is interpolated.
- Demo data is labelled as simulated everywhere it appears.
- Email delivery is marked `sent` only after the provider accepts the message; otherwise `failed`
  after retries, or `skipped` when unconfigured.
- Discord follows the same rule and reports `skipped` without a bot token.

## Not yet implemented

Stated plainly so it is not assumed:

- **Rate limiting / brute-force protection.** Login and password reset are not throttled. This is
  the highest-priority gap before public launch.
- **Account lockout** after repeated failures.
- **MFA** (TOTP or WebAuthn).
- **CSRF tokens.** State-changing requests rely on `SameSite` cookie behaviour.
- **Audit log viewer.** Reset and verification events are written to `audit_logs`, but only admins
  with database access can read them.
- **Secret rotation procedure.**
- **Backup / restore automation.**

## Responsible disclosure

Report suspected vulnerabilities privately to the maintainers rather than opening a public issue.

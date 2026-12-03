# PR #1 + PR #2 integration checkpoint

Date: 2026-12-03
Branch: `integration/pr1-pr2-review-20261203`
Base: PR #1 head `2628568783634c20f7b730978931e704f732a03b`

## Safety boundary

- This branch is isolated from `main`.
- No PR has been merged and no Render deployment was triggered.
- No Render environment variables, production database, customer orders, payment records, or secrets were read or changed.
- Do not run migrations against production until a fresh verified backup and isolated restore rehearsal are complete and the owner explicitly approves.

## Latest verified cloud checks (2026-12-03)

- Integration branch comparison: `main...integration/pr1-pr2-review-20261203` is **112 commits ahead, 0 behind** at the time of this check. The shared base is `b71055e064b6891efdf82145a07c11012aa17962`.
- Node validation run [#137](https://github.com/kyawhtetcreative-studio/htet-kabar/actions/runs/47030110353) passed on commit `a006f0ce00a71e588dcfeb28daf574372fb7c92f`. The job completed `npm ci`, `npm run check`, and `npm test` successfully using ephemeral PostgreSQL 16.
- Android workflow run [#5](https://github.com/kyawhtetcreative-studio/htet-kabar/actions/runs/47026888915) passed on earlier commit `1e33f8b21d9503c0d562ae2e5e527d2d8e01f6de`. It completed Flutter formatting/analyze and generated a debug APK artifact named `htet-kabar-android-debug-apk` (about 80.6 MB). This Android result is **not yet a verification of the latest Node commit**.
- The Android artifact is available until 2027-03-03 through the workflow run's Artifacts section. It is a debug build, not a production/release-signed APK.

- Node validation run [#140](https://github.com/kyawhtetcreative-studio/htet-kabar/actions/runs/47031558835) passed on commit `0b24e766c2414d8f0b3d3337a542e72325c1c9db`, including `npm ci`, `npm run check`, and `npm test` with ephemeral PostgreSQL.

- Node validation run [#146](https://github.com/kyawhtetcreative-studio/htet-kabar/actions/runs/47032300996) and pull-request validation run [#147](https://github.com/kyawhtetcreative-studio/htet-kabar/actions/runs/47032309170) both passed on the database backup runbook commit `8cda61b59f8864377d0984cfb8c21bb0479dbc38`, including dependency installation, syntax checks, and the test suite with ephemeral PostgreSQL.
- A production database expiry/backup/restore procedure is documented in [docs/operations/database-expiry-backup-runbook.md](../operations/database-expiry-backup-runbook.md). It is a runbook only: no production backup, restore, migration, or environment change has been executed.

## Additional review findings (2026-12-03)

- The current integration `server.js` already contains a `databaseSslOptions()` helper that sets `rejectUnauthorized: false` for Render, Supabase, and Neon connection URLs. This disables server-certificate verification. It must not be treated as a PR #2-only issue, and it must not be silently changed until the actual Render PostgreSQL TLS/CA requirements are confirmed. Before production connection, prefer verified CA-based TLS; otherwise document the provider's exact supported mode and residual risk.
- The integration branch currently contains the mobile Flutter client, API contract documentation, and additive migration 009, but it does **not** yet contain the PR #2 `/api/v1` server implementation. `package.json` also does not yet include the Google native ID-token verification dependency. Therefore the native app is not yet connected to a working integrated mobile API.
- The web Google OAuth flow is separate and must remain so. Do not claim native Google login works until server-side ID-token audience and verified-email checks, session rotation/replay handling, customer ownership checks, and disposable-PostgreSQL integration tests are implemented.

## PR #2 server-route audit (2026-12-03)

A read-only review of PR #2's original `server.js` found additional reasons not to copy its admin routes wholesale:

- Its admin order-status PATCH accepts a list of status strings and writes the new status directly; it does not use PR #1's `validateOrderStatusTransition` rules or write the hardened admin audit log.
- Its admin payment-review PATCH updates payment and order payment status in a transaction, but does not write PR #1's admin audit record or reuse the hardened payment-review gate.
- These PR #2 admin handlers must not replace the PR #1 handlers. The mobile customer API should be integrated as customer-only routes and call the same validated service/payment/order domain operations where appropriate.
- The mobile payment-submission endpoint is customer-scoped and leaves the payment pending for human review, but receipt upload is absent. It must not be described as a complete payment flow until private receipt storage and authenticated upload/retrieval are implemented.
- The PR #2 code references the Google ID-token verifier and crypto helpers; its dependency/lockfile changes must be reviewed and carried over only with a consistent lockfile.

## Migration numbering conflict resolved in this branch

PR #1 already contains migration versions `001` through `008`, including `003_payment_accounts.sql`.
PR #2 independently introduced `003_mobile_customer_sessions.sql`, which collides with PR #1's version 003.

This branch carries the mobile-session migration as `009_mobile_customer_sessions.sql`.
It is additive: `orders.customer_id` is nullable, so existing guest orders remain valid; refresh tokens are stored only as SHA-256 hashes; session expiry, revocation, and token rotation metadata are retained.

The original PR #2 migration remains unchanged on its source branch. Do not apply both migration files.

## Code integration still required

1. Reconcile PR #1's hardened `server.js` with PR #2's `/api/v1` mobile routes. Preserve PR #1's configurable `resolveTrustProxyHops`, same-origin validation, input validators, transaction handling, order-state transition rules, payment gates, and admin audit logging.
2. Do not replace PR #1's payment submission/review routes with the simpler PR #2 versions. Mobile payment submissions must use the same pending-payment model and must never auto-approve or auto-reject.
3. Keep the existing web Google OAuth session flow separate from the native mobile bearer-token flow. Verify Google ID token audience and verified email on the server.
4. Reconcile PostgreSQL TLS configuration with the actual Render certificate/connection requirements. PR #2 currently sets `rejectUnauthorized: false`; do not blindly carry that into the integrated server. Prefer certificate-chain verification with the provider's trusted CA where supported. If Render's documented connection mode requires encryption without verifiable CA, record the residual risk and explicit provider guidance rather than silently weakening TLS.
5. Add mobile API integration tests using disposable local/CI PostgreSQL. Test refresh rotation, replay revocation, customer-owned order isolation, and manual payment submission.
6. Add private receipt upload/retrieval to mobile only after selecting secure private storage and adding strict size, MIME/signature, ownership, and authorization checks. The current PR #2 API does not upload receipt files.
7. The Android workflow currently generates a temporary Android host project at build time; no committed native Android host project is present. Confirm the generated APK's package/application identity and release-signing process before distribution.

## Verification required before merge

- Re-run both Node and Android workflows against the final integration head after mobile API integration.
- Run PostgreSQL integration tests against a disposable database.
- Review dependency lockfile consistency and ensure Google auth dependencies are pinned/locked.
- Confirm no secrets or production URLs/credentials are committed.
- Review all changed routes for admin/customer authorization and ensure payment approval remains manual.
- Run backup/restore rehearsal and production readiness review separately; no production mutation is authorized by this checkpoint.


## Current integration-branch server audit (2026-12-03)

A direct read-only inspection of the current integration branch `server.js` and `lib/auth-claims.js` confirms these additional implementation gaps:

- The existing web Google OAuth callback creates a stateless seven-day `hk_customer` JWT. It does not create a row in `customer_sessions`, rotate refresh tokens, or support server-side session revocation. The logout route clears the browser cookie but cannot revoke an already copied JWT. Do not present this as the PR #2 native refresh-session architecture.
- The existing web OAuth flow verifies `email_verified === true` after fetching Google userinfo and checks OAuth state, but it does not implement the native Google ID-token audience-validation flow. Keep the two flows separate until the native verifier is integrated and tested.
- The current public `POST /api/orders` route inserts guest orders without setting `orders.customer_id`. This is compatible with the nullable migration, but customer-owned mobile orders are not yet wired to authenticated customer identity.
- The existing payment submission route is guest-accessible and binds the order lookup to order code plus phone; it does correctly leave submitted payments pending for admin review. A future mobile route must bind ownership to the authenticated customer and reuse the same payment validation/review invariants rather than weakening this existing flow.
- The admin order-status and payment-review handlers in the current integration server use row locks, validated status transitions, and audit records. Preserve these exact protections when adding mobile functionality; do not replace them with PR #2's weaker admin routes.
- Render's hosted database connector could not query the production database because the database currently blocks all external connections with an empty IP allowlist. No allowlist change was made. A production backup has not been created; the documented local PowerShell backup procedure remains the safe next step.


## Reference

- PR #1: https://github.com/kyawhtetcreative-studio/htet-kabar/pull/1
- PR #2: https://github.com/kyawhtetcreative-studio/htet-kabar/pull/2
- node-postgres TLS guide: https://node-postgres.com/features/ssl
- PostgreSQL TLS identity verification: https://www.postgresql.org/docs/current/libpq-ssl.html


## Security follow-up (2026-12-03)

The integration branch now applies a shared API rate limit to `/api` and a stricter additional limit to `/api/admin`. Existing stricter limits for admin login, order creation, payment submission, Google OAuth, and order tracking remain in place. This addresses the broad CodeQL missing-rate-limit pattern without weakening endpoint-specific throttles.

The server and migration script now parse `DATABASE_URL` with the URL parser and match exact managed-host DNS suffixes (`supabase.co`, `neon.tech`, `render.com`) instead of searching arbitrary URL substrings. This addresses the incomplete URL substring-matching finding.

Residual TLS risk remains: the current managed-host connection mode still sets `rejectUnauthorized: false`. This encrypts traffic but does not verify the database server certificate identity. Before production use, confirm the provider's supported CA/verification configuration and replace this with verified TLS where possible. Do not describe TLS identity verification as complete.

The Node validation workflow passed on commit `8d0ceae32b7d5b9c35d07b4252452825a20b76d1`. CodeQL must be re-run/reviewed against the latest PR head to confirm the findings have cleared; no alert is considered resolved solely because code changed.

Production blockers remain unchanged: no production database backup/restore rehearsal has been performed; Render production environment secrets are not configured; customer mobile routes/session revocation/ownership-bound order and payment APIs are not integrated; private receipt storage and end-to-end browser/mobile verification remain outstanding. PR #3 remains open and must not be merged or deployed until these are completed.


## Customer browser session hardening (2026-12-03)

The existing web Google OAuth callback now creates a row in `customer_sessions` and issues a 15-minute access cookie plus a 30-day opaque refresh cookie. Only the SHA-256 refresh-token hash is stored in PostgreSQL. The customer authentication middleware checks the session row on every authenticated request, so revocation takes effect server-side rather than relying only on JWT expiry.

The browser refresh endpoint rotates the refresh token transactionally, revokes the previous session row, and links it to the replacement row. Reuse of a previously revoked refresh token revokes all currently active sessions for that customer. An expired refresh token revokes only its own session. Logout revokes the current session using the access or refresh cookie and clears both cookies. The browser API helper attempts one refresh and retries the original customer request once after an access-token 401.

Pure helper tests cover opaque refresh-token format, SHA-256 hashing, malformed input rejection, UUID session IDs and configured token lifetimes. The database migration is additive and the existing startup migration runner applies migrations before the web server begins listening.

Limitations still outstanding: the mobile `/api/v1` routes and native Google ID-token verifier are not integrated; mobile bearer-token authentication is not yet supported by the server; mobile customer-owned order creation/listing/payment submission is not implemented; receipt upload remains unimplemented. No live database migration, OAuth sign-in, session rotation, or browser end-to-end test has been performed because production DB credentials are not configured and no disposable runtime DB was available in this work session.

## Customer-owned order/payment routes (2026-12-03)

The hardened server now accepts a server-issued customer access JWT from either the existing HttpOnly customer cookie or an explicit Bearer authorization header. Both forms must contain a valid customer ID and active `customer_sessions` row.

Added customer-scoped endpoints:
- `GET /api/customer/orders`: lists up to 100 orders for the authenticated customer only.
- `POST /api/customer/orders`: creates an order with `customer_id` taken from the authenticated session; the selected active service/package and price are loaded from PostgreSQL rather than trusting a client-supplied total.
- `GET /api/customer/orders/:code`: retrieves only an order whose code and `customer_id` both match.
- `POST /api/customer/orders/:code/payment`: locks an owned order, uses existing payment and receipt validators, rejects already-paid or already-pending submissions, stores the payment as submitted, and leaves approval/rejection to the human admin dashboard.

Cookie-authenticated writes retain same-origin protection. Bearer-authenticated writes do not rely on browser cookies and therefore bypass the cookie CSRF origin check only after the customer authentication middleware has validated the bearer token. These routes do not expose admin functions.

Static contract tests now assert bearer/session checks, customer ownership filters, database-derived package pricing, and the pending-only manual payment gate. They do not replace live PostgreSQL integration tests. The native Google ID-token exchange, native mobile token acquisition, `/api/v1` routes, receipt-storage review for mobile, and browser/mobile E2E remain outstanding.
### Customer account UI and PostgreSQL integration coverage

The public web customer account now routes signed-in order creation and payment submission through the customer-owned endpoints and displays the authenticated customer's order history. Guest order submission and guest phone-based tracking remain available as before.

The dedicated PostgreSQL integration test has been updated to seed a real customer session row, verify refresh-token rotation and session replacement, verify revoked-refresh-token replay revokes active sessions, create and list a customer-owned order, submit a customer-owned payment that remains pending, and verify a second customer cannot read the first customer's order. These checks run only when the CI job enables its dedicated isolated `htet_kabar_test` database; the ordinary Node test suite includes static contract checks but does not prove production database behavior.

Current head verification is running in GitHub Actions; do not treat the code as validated until the latest Node validation run completes successfully.
## Latest CI result (2026-12-03)

Node validation workflow run `47036183997` passed on commit `7d50392a52ad1232815a0be989780531433472b4`. The run completed `npm ci`, `npm run check`, and `npm test` successfully, including the dedicated PostgreSQL 16 integration test job. The integration test covers a local disposable `htet_kabar_test` database only; this is not a production backup/restore rehearsal and does not verify the Render production database.

The prior run `47035899124` failed because the old integration fixture still minted a stateless customer JWT without a `customer_sessions` row. The test fixture was corrected to create a hashed refresh-token session, then expanded to exercise refresh rotation/replay revocation, authenticated customer order creation/listing, cross-customer order isolation and pending payment/manual admin review. The corrected run is green; do not treat the earlier failure as the final branch status.
# PR #1 + PR #2 integration checkpoint

Date: 2026-12-03
Branch: `integration/pr1-pr2-review-20261203`
Base: PR #1 head `2628568783634c20f7b730978931e704f732a03b`

## Safety boundary

- This branch is isolated from `main`.
- No PR has been merged and no Render deployment was triggered.
- No Render environment variables, production database, customer orders, payment records, or secrets were read or changed.
- Do not run migrations against production until a fresh verified backup and isolated restore rehearsal are complete and the owner explicitly approves.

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
7. Confirm the Android workflow actually produces an APK and analyze output. Its current workflow generates a temporary Android host project at build time; no committed native Android host project is present.

## Verification required before merge

- Rebase/update from current `main` and inspect conflicts.
- Run `npm ci`, `npm run check`, and the full test suite.
- Run PostgreSQL integration tests against a disposable database.
- Run Flutter format/analyze and build the debug APK; retain the CI artifact.
- Review dependency lockfile consistency.
- Confirm no secrets or production URLs/credentials are committed.
- Review all changed routes for admin/customer authorization and ensure payment approval remains manual.
- Run backup/restore rehearsal and production readiness review separately; no production mutation is authorized by this checkpoint.

## Reference

- PR #1: https://github.com/kyawhtetcreative-studio/htet-kabar/pull/1
- PR #2: https://github.com/kyawhtetcreative-studio/htet-kabar/pull/2
- node-postgres TLS guide: https://node-postgres.com/features/ssl
- PostgreSQL TLS identity verification: https://www.postgresql.org/docs/current/libpq-ssl.html

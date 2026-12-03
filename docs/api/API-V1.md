# HTET KABAR API v1 — Implementation Notes

- Status: Native mobile `/api/v1` contract/design only; browser Google OAuth now uses revocable rotating customer sessions, but mobile bearer-token routes are not integrated or deployed
- Mobile build: Flutter analyze and Android debug APK CI succeeded on 2026-12-03
- Base path: `/api/v1`
- Transport: HTTPS in deployed environments
- Canonical data store: existing HTET KABAR PostgreSQL database

## Public endpoints

| Method | Path | Purpose |
|---|---|---|
| GET | `/mobile-config` | Public mobile bootstrap config; exposes only the OAuth client ID (not a secret) |
| GET | `/health` | API/database readiness |
| GET | `/services` | Active services and packages |
| GET | `/site-settings` | Public brand and announcement fields |

All public responses use the existing PostgreSQL records. No admin-only settings are returned.

## Mobile authentication

| Method | Path | Purpose |
|---|---|---|
| POST | `/auth/google` | Verify native Google ID token and create customer session |
| POST | `/auth/refresh` | Rotate refresh token and issue a new access token |
| POST | `/auth/logout` | Revoke the supplied refresh token |
| GET | `/customer/me` | Return authenticated customer profile |

All customer routes require `Authorization: Bearer <accessToken>`. Access tokens expire after 15 minutes. Refresh tokens are opaque random values; only SHA-256 hashes are stored in PostgreSQL. Refresh tokens rotate on use. Reuse of a revoked refresh token revokes the customer's active sessions.

### Google sign-in configuration

Create two OAuth clients in the same Google Cloud project: (1) an Android client registered with the app's exact package name and signing SHA-1, and (2) a Web application client. The Flutter `google_sign_in` plugin uses the Web client ID as `serverClientId`; this sets the ID token audience. Set that Web application client ID as `GOOGLE_WEB_CLIENT_ID` on the backend. If the existing web sign-in already uses the same Web OAuth client, the backend can reuse `GOOGLE_CLIENT_ID` as a fallback; `GOOGLE_WEB_CLIENT_ID` takes precedence when set. The Android client ID identifies the installed app, while the Web client ID is the backend token audience. The backend uses Google's `google-auth-library` to verify signature and audience, then requires a subject, email and `email_verified=true`. Never put a client secret in the APK.

## Customer orders and payments

| Method | Path | Purpose |
|---|---|---|
| POST | `/orders` | Create an order owned by the authenticated customer |
| GET | `/orders` | List only the authenticated customer's orders |
| GET | `/orders/{orderCode}` | Read only an order owned by that customer |
| POST | `/orders/{orderCode}/payment-submissions` | Submit payment method, transaction reference, last six digits, date and time |

The backend looks up the active service/package and calculates the price from PostgreSQL. Client-submitted totals are not accepted. Every order lookup and payment submission checks both the authenticated customer ID and the order details.

Payment submissions remain pending until a human admin reviews them in the existing web dashboard. No AI or automation can approve/reject a payment.

## Required additive migration

Before enabling authenticated mobile orders, review and apply `database/migrations/009_mobile_customer_sessions.sql` to the HTET KABAR database. It adds nullable `orders.customer_id`, an index, and the `customer_sessions` table. It does not delete or rewrite existing records; existing guest orders remain unowned and continue using the existing guest tracking flow.

**Do not apply this migration to the unrelated Finance Manager Supabase project.** Do not apply it to production until a verified backup exists, restore has been rehearsed, and the owner approves the maintenance action.

## Not yet implemented

- Payment receipt file upload. The current API accepts transaction details only. Receipt storage needs an approved private object-storage target, file-signature/size validation and owner-checked retrieval.
- Cursor pagination (current order list is bounded by a maximum limit).
- Mobile API server routes are not yet integrated into the hardened PR #1 server.
- Flutter app source builds successfully in CI, but the current branch does not yet contain a complete mobile UI or live backend integration.
- End-to-end API integration tests against a disposable PostgreSQL database.

## Security and compatibility

- Existing unversioned web endpoints remain unchanged.
- Admin endpoints are not exposed in the customer API.
- Private API responses use `Cache-Control: no-store`.
- Login and write routes are rate-limited.
- The existing application startup migration runner applies pending migrations before the HTTP listener starts; production migration changes still require a verified backup, reviewed migration files and an approved maintenance window.
- Never expose secrets, refresh tokens, admin tokens, or public receipt URLs in logs or app bundles.

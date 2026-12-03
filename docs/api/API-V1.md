# HTET KABAR API v1 — Implementation Notes

- Status: Native mobile `/api/v1` routes and Google ID-token exchange are implemented on the integration branch; production OAuth configuration and end-to-end verification remain pending
- Mobile build: Android workflow run #6 passed on 2026-12-03; Flutter analyze and debug APK build succeeded, and the APK artifact was uploaded ([workflow](https://github.com/kyawhtetcreative-studio/htet-kabar/actions/runs/47041894643))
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

## Implemented authenticated customer web API (integration branch)

These unversioned routes use the same revocable customer session as web Google OAuth. The authentication middleware accepts either the HttpOnly customer cookie or a server-issued `Authorization: Bearer` access token. Browser write requests require same-origin validation; bearer-authenticated requests use token authorization rather than cookie CSRF protection.

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/customer/orders` | List up to 100 orders belonging only to the signed-in customer |
| POST | `/api/customer/orders` | Create an order with `customer_id` from the verified session; price is read from the active database package |
| GET | `/api/customer/orders/{orderCode}` | Read an order only when both order code and authenticated customer ID match |
| POST | `/api/customer/orders/{orderCode}/payment` | Submit payment details/optional validated receipt for an owned order; remains pending for admin review |

The native app exchanges a Google ID token for a short-lived bearer access token and a rotating opaque refresh token. The server verifies the token signature, issuer, expiry and configured web-client audience through google-auth-library, and requires a verified email. Versioned customer routes reuse the hardened customer-owned order and manual-payment handlers; the payment-submission route maps to the existing pending-only review flow.

## Required additive migration

Before enabling authenticated mobile orders, review and apply `database/migrations/009_mobile_customer_sessions.sql` to the HTET KABAR database. It adds nullable `orders.customer_id`, an index, and the `customer_sessions` table. It does not delete or rewrite existing records; existing guest orders remain unowned and continue using the existing guest tracking flow.

**Do not apply this migration to the unrelated Finance Manager Supabase project.** Do not apply it to production until a verified backup exists, restore has been rehearsed, and the owner approves the maintenance action.

## Not yet implemented

- Payment receipt file upload. The current API accepts transaction details only. Receipt storage needs an approved private object-storage target, file-signature/size validation and owner-checked retrieval.
- Cursor pagination (current order list is bounded by a maximum limit).
- Mobile API routes are implemented on the integration branch; PostgreSQL-backed endpoint tests pass on isolated local PostgreSQL 19 and CI PostgreSQL 16. Production smoke tests remain pending.
- The Flutter UI and versioned server routes are integrated on this branch; current Flutter changes and PostgreSQL-backed mobile endpoint tests must pass CI before release.
- End-to-end native Google sign-in and API integration tests against a disposable PostgreSQL database.

## Security and compatibility

- Existing unversioned web endpoints remain unchanged.
- Admin endpoints are not exposed in the customer API.
- Private API responses use `Cache-Control: no-store`.
- Login and write routes are rate-limited.
- The existing application startup migration runner applies pending migrations before the HTTP listener starts; production migration changes still require a verified backup, reviewed migration files and an approved maintenance window.
- Never expose secrets, refresh tokens, admin tokens, or public receipt URLs in logs or app bundles.

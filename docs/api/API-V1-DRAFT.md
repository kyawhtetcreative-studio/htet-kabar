# HTET KABAR API v1 — Implementation Notes

- Status: Implemented on feature branch; not deployed
- Base path: `/api/v1`
- Transport: HTTPS in deployed environments
- Canonical data store: existing HTET KABAR PostgreSQL database

## Public endpoints

| Method | Path | Purpose |
|---|---|---|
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

Set `GOOGLE_ANDROID_CLIENT_ID` in the server environment to the OAuth 2.0 Android client ID. The mobile app sends the ID token from Google's native sign-in SDK. The backend uses Google's `google-auth-library` to verify the token signature and audience, then requires a subject, email and `email_verified=true`. Do not place a Google client secret in the Android app. Do not use the Web OAuth client ID in place of the Android client ID.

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

Before enabling authenticated mobile orders, review and apply `database/migrations/003_mobile_customer_sessions.sql` to the HTET KABAR database. It adds nullable `orders.customer_id`, an index, and the `customer_sessions` table. It does not delete or rewrite existing records; existing guest orders remain unowned and continue using the existing guest tracking flow.

**Do not apply this migration to the unrelated Finance Manager Supabase project.** Do not apply it to production until a verified backup exists, restore has been rehearsed, and the owner approves the maintenance action.

## Not yet implemented

- Payment receipt file upload. The current API accepts transaction details only. Receipt storage needs an approved private object-storage target, file-signature/size validation and owner-checked retrieval.
- Cursor pagination (current order list is bounded by a maximum limit).
- Native Flutter app UI and Google Credential Manager integration.
- API integration tests against a disposable PostgreSQL database.

## Security and compatibility

- Existing unversioned web endpoints remain unchanged.
- Admin endpoints are not exposed in the customer API.
- Private API responses use `Cache-Control: no-store`.
- Login and write routes are rate-limited.
- No database migration is run automatically by application startup.
- Never expose secrets, refresh tokens, admin tokens, or public receipt URLs in logs or app bundles.

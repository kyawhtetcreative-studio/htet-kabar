# HTET KABAR API v1 — Draft Contract

- Status: Draft for implementation
- Date: 2026-12-01
- Base path: `/api/v1`
- Transport: HTTPS in deployed environments
- Canonical data store: existing HTET KABAR PostgreSQL database

This contract is additive. Existing web routes remain supported until explicit deprecation and regression testing.

## Conventions
- JSON request/response bodies use UTF-8.
- Private responses include `Cache-Control: no-store`.
- Errors use `{ "error": { "code": "…", "message": "…" } }`.
- IDs and order codes are opaque strings.
- Money is returned as a decimal string plus currency code; the server calculates totals.
- Timestamps are ISO-8601 UTC.
- Pagination uses bounded `limit` and opaque `cursor`.

## Public endpoints
| Method | Path | Purpose |
|---|---|---|
| GET | `/health` | API/database readiness; no secrets |
| GET | `/services` | Active services and packages |
| GET | `/site-settings` | Public brand and announcement content |
| GET | `/payment-accounts` | Public payment instructions only |

## Customer identity
| Method | Path | Purpose |
|---|---|---|
| POST | `/auth/google` | Exchange Google ID token from native sign-in SDK |
| POST | `/auth/refresh` | Rotate refresh credential and issue short-lived access token |
| POST | `/auth/logout` | Revoke current refresh session |
| GET | `/customer/me` | Return safe customer profile |

### Google sign-in request
```json
{ "idToken": "<Google ID token obtained from Android Credential Manager / Google sign-in>" }
```
The backend validates token signature, issuer, expiry, audience and verified email. The stable Google `sub` is the provider identity key. Client-supplied email/name/avatar is not proof of identity. Reject unverified or invalid tokens. Finalize access/refresh token transport, expiry, rotation and reuse detection before implementation. Never issue an admin token or expose a Google client secret to the app.

## Customer orders
| Method | Path | Purpose |
|---|---|---|
| POST | `/orders` | Create order using server-validated service/package IDs |
| GET | `/orders` | List only orders owned by authenticated customer |
| GET | `/orders/{orderCode}` | Read owned order; preserve existing guest tracking flow |
| POST | `/orders/{orderCode}/payment-submissions` | Submit method, reference, date/time and evidence metadata |

The server looks up package and price from PostgreSQL and ignores/rejects client totals. Authenticated orders use server-derived customer ID. Existing guest orders/tracking continue to work.

## Payment evidence
- Evidence files are private; no public bucket or permanent public URL.
- Validate MIME type, file signature, size, image dimensions and allowed extensions.
- Generate opaque object keys; do not use client paths as object keys.
- Check order ownership before upload/retrieval/deletion.
- Payment approval/rejection remains an explicit human admin action.
- The customer app may display payment status but cannot set it.
- Storage provider, size limits, retention and upload protocol require security review before implementation.

## Admin boundary
No admin endpoints are included in this customer API contract. Existing admin routes remain behind server-side admin authorization and same-origin protections. Do not expose admin functions through Flutter.

## Compatibility and migration
- Do not rename/remove existing tables or routes.
- Proposed additive schema only (not implemented): nullable `orders.customer_id` referencing `customers.id`; refresh-session table storing hashed opaque refresh tokens, expiry, revocation and rotation metadata.
- Test idempotent migrations against a disposable database.
- Do not apply production migrations until a verified backup exists and the user approves.

## Acceptance criteria
1. Existing web customer/admin workflows pass regression tests.
2. Public API returns public fields only.
3. Invalid, expired, wrong-audience or unverified Google tokens are rejected.
4. Customer A cannot read/upload evidence for Customer B's orders.
5. Modified client totals cannot override server prices.
6. Guest tracking remains functional.
7. Payment stays pending until human admin review.
8. No secrets/private receipt URLs appear in app bundles, logs or API responses.

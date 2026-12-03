# ADR-001: Hybrid Web and Flutter Architecture

- Status: Proposed architecture; implementation and security review pending on integration branch
- Date: 2026-12-01
- Scope: HTET KABAR customer web platform and Android client

## Context
HTET KABAR already has a Node.js/Express application, PostgreSQL schema, customer order/manual-payment flows, and an admin interface. The existing database and web application remain the operational source of truth. A mobile client must not fork business logic or create duplicate business records.

## Decision
1. Keep the existing Node.js/Express backend and PostgreSQL database canonical.
2. Keep the current web customer experience and admin dashboard operational. Do not remove existing routes during the mobile milestone.
3. Add a versioned HTTPS API under `/api/v1`; retain existing unversioned endpoints for compatibility.
4. Build Flutter Android as a customer-only client. It must not connect directly to PostgreSQL or Supabase.
5. Keep admin operations in the existing web admin interface. The mobile app must not contain admin screens, credentials, or privileged scopes.
6. Use Google's supported native sign-in flow. Register an Android OAuth client with the package name and signing SHA-1, plus a Web application OAuth client. Flutter's `google_sign_in` uses the Web client ID as `serverClientId`; the resulting ID token audience is that Web client ID, configured on the backend as `GOOGLE_WEB_CLIENT_ID`. The backend validates signature, issuer, expiry, audience and verified email, then maps stable Google `sub` to the existing `customers` record. Never embed a Google client secret in the APK.
7. Design mobile-specific short-lived access credentials and revocable refresh credentials. Never reuse admin tokens/cookies for mobile customers.
8. Preserve guest order tracking while introducing optional customer ownership. Existing orders remain valid.
9. Keep payment review manual. AI, Gemini, n8n and background automation must never approve/reject payments.
10. Store payment evidence in private object storage with server-authorized access. A dedicated HTET KABAR bucket/project must be approved before use.
11. PostgreSQL remains authoritative for prices, catalog, order/payment state and audit history. The server recalculates prices.
12. Supabase is optional supporting infrastructure only. The connected Finance Manager project is unrelated and must not be modified or reused.
13. Use GitHub Actions for validation and Android build artifacts. Keep production deployment manual until backup, restore, migration and rollback checks pass.

## Data and security invariants
- Never delete, truncate, recreate, or bulk-transform existing customer, order, payment, service or admin data.
- Add schema changes only through reviewed, additive, idempotent PostgreSQL migrations.
- Preserve existing order codes and guest tracking.
- Enforce customer ownership on every customer-specific order/payment query.
- Validate Google token audience, issuer, expiry and `email_verified=true`.
- Use HTTPS, request validation, rate limits, secure headers, no-store for private data and audit logs for privileged changes.
- Keep receipt objects private and verify ownership before issuing short-lived access.
- Never put secrets in source code, mobile assets, build artifacts, logs or screenshots.
- Do not change production environment variables, database contents, DNS or deployment configuration without explicit approval.

## Delivery sequence
- A1: document and review versioned API and identity contract.
- A2: create Flutter Android customer-app skeleton and environment configuration.
- A3: connect public catalog and site content.
- A4: implement customer Google sign-in and server-owned sessions.
- A5: implement customer orders, payment evidence upload and tracking.
- A6: complete security tests, backup/restore rehearsal and release checks.
- A7: consider Flutter Web and optional supporting storage after Android/API stability.

## Consequences
The existing web application remains available while mobile functionality is added incrementally. The first mobile release may require additive schema changes for customer ownership and refresh sessions. Test migrations on a disposable database before production use.

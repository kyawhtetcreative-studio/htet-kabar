# HTET KABAR — PostgreSQL Recovery and Production Readiness

> This runbook is for an operator restoring database access. It does not perform billing actions, alter production data, or claim a backup exists.

## Current platform constraint

Render Free Postgres is a prototype tier, not a production database: it is limited to 1 GB, expires 30 days after creation, becomes inaccessible at expiry, and has a 14-day upgrade grace period before deletion. Free databases do not include managed backups. Confirm current limits in the [Render Free service documentation](https://render.com/docs/free).

The linked HTET KABAR database `htet_kabar_db` is currently reported by Render as **suspended by billing**. Its recorded expiry is **2026-12-21 04:26:42 UTC** (2026-12-21 10:56:42 Myanmar time). Based on Render's documented 14-day upgrade grace period, the expected end of that window is approximately **2027-01-04 04:26:42 UTC** (2027-01-04 10:56:42 Myanmar time). This is a calculated estimate, not a provider-confirmed deletion timestamp; the Render Dashboard and Support are authoritative. As of 2026-12-24, do not assume the data is already deleted, but treat it as unavailable until access is restored. Treat all stored orders, payment submissions, customer records and service settings as potentially valuable. Do not recreate or overwrite the database to make the app appear healthy.

## Recovery sequence (operator must execute)

1. Open the database in the Render dashboard and resolve the billing suspension or select an appropriate database plan. Review charges before confirming.
2. Verify the original database becomes accessible. If it remains suspended or the dashboard indicates deletion, contact Render Support promptly and ask whether recovery is still possible. Do not create a replacement and point production at it before checking whether the original can be recovered.
3. From a trusted workstation with PostgreSQL client tools installed, obtain the database's **External Database URL** from Render. Keep it in a secret manager or temporary environment variable; never paste it into logs, Git, chat, or this runbook.
4. Create a private, encrypted backup archive:
   ```sh
   pg_dump --format=custom --no-owner --no-acl --file=htet-kabar-pre-recovery.dump "$DATABASE_URL"
   ```
   Protect the archive; it contains customer and payment-related data. Restrict access and retention.
5. Verify the archive is readable:
   ```sh
   pg_restore --list htet-kabar-pre-recovery.dump
   ```
6. Restore into a **separate, disposable PostgreSQL test database**, not production:
   ```sh
   pg_restore --clean --if-exists --no-owner --no-acl --dbname="$RESTORE_TEST_URL" htet-kabar-pre-recovery.dump
   ```
   Review the output and resolve required extensions/permissions before proceeding.
7. Compare schema, migration history, row counts for services, orders, payments, admins, customers and site settings. Check order/payment foreign keys and representative records without printing sensitive customer values.
8. Record backup timestamp, source database identity, archive checksum, restore result, and operator. Keep at least one protected copy outside the database provider.
9. Only after recovery and restore checks pass, plan application reconnection and a maintenance window. Review migration scripts first; do not run migrations against the recovered database without a backup and explicit operator approval.

## Application configuration checklist

Set secrets only in Render Environment Variables / Secret Files or a dedicated secret manager:

- `DATABASE_URL`: private connection URL when app and database are in the same Render region; verify TLS settings against the provider's certificate instructions.
- `JWT_SECRET`: cryptographically random value with at least 32 characters; rotate only with a planned session invalidation.
- `ADMIN_EMAIL` and `ADMIN_PASSWORD`: provision via the documented admin setup tool; never commit credentials.
- Google OAuth credentials and redirect URL: configure only if customer OAuth is enabled.

Verify the deployed service's health endpoint reports database connectivity, not static-preview availability. Keep health checks non-sensitive and rate-limited.

## Release gate

Do not declare production ready until all are true:

- Paid/production-suitable persistent PostgreSQL plan and retention policy are selected.
- A recent encrypted backup is available and a restore drill has passed.
- CI runs syntax checks and the full test suite, including API route-preservation, authorization, CSRF/origin, payment-review and customer-order ownership tests.
- Admin and customer authentication use secure cookies, validated sessions and appropriate CSRF protections.
- Payment proofs are stored privately, access-controlled and never served as public static files.
- Manual payment verification is clearly stated; only an authorized admin can approve/reject.
- Live end-to-end tests pass for catalog, order creation, payment submission, admin review, status tracking and backup recovery.
- Monitoring, incident contacts, secret rotation and rollback steps are documented.

## Official provider references

- [Render Free services and Postgres limits](https://render.com/docs/free)
- [Render managed PostgreSQL hosting and recovery options](https://render.com/hosting/postgresql)
- [Render Postgres recovery and backups](https://render.com/docs/postgresql-backups)
- [Create and connect to Render Postgres](https://render.com/docs/postgresql-creating-connecting)

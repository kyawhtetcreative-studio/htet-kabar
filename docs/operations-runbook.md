# HTET KABAR Operations Runbook

This runbook documents safe deployment, database, backup, and recovery procedures for the existing HTET KABAR Render stack. It contains no credentials or customer/payment records.

## Existing Render stack (verified 2026-11-29)

- Web service: `htet-kabar`, Node runtime, Oregon, Free plan.
- Database: `htet_kabar_db`, PostgreSQL 18, Oregon, Free plan.
- The web service deploys from `main` and has automatic deploys enabled.
- The Oregon web service `htet-kabar` is on the Free plan, deploys `main` automatically, and still uses build command `npm install`, start command `npm run start`, and no configured health-check path. Its latest deployment remains the older live commit `29a4ab4`; the later 2026-11-21 attempts are `update_failed`.
- The database is marked available; its external IP allowlist is empty.
- The Free database is scheduled to expire on **2026-12-21**. Treat this as a hard migration/backup deadline.
- The existing service is public; the database should not be made publicly reachable.

The repository's root `render.yaml` describes a separate stack with different resource names in Singapore. **Do not apply that Blueprint to the existing Oregon resources** unless a second stack is intentionally being created and reviewed.

## Current deployment blocker (verified 2026-11-29)

- The most recent successful Render deploy still runs the older `main` commit `29a4ab445d929b4ee7df8b390d7014e5cb89b0cc` from 2026-11-20.
- Deploy attempts for later `main` commits on 2026-11-21 built successfully but the application process exited with code 1.
- The latest available application logs (2026-11-28 14:32 UTC) show the service starting in static-preview mode because database/admin secret configuration is missing. The static page may respond, but API data features are unavailable; do not treat this as a healthy production backend.

The backend requires:

- `DATABASE_URL`: the existing database's **Internal Database URL** for the Render web service.
- `JWT_SECRET`: a randomly generated, private secret of at least 32 characters.

Do not paste either value into GitHub, source files, screenshots, or chat. Add them only in the Render service's Environment page. Use Render's database connection reference/selector where available so the internal URL is not copied through an exposed channel.

The service also supports first-time admin seeding:

- `ADMIN_EMAIL`
- `ADMIN_PASSWORD` (at least 12 characters)

These are only used to create an admin when that email does not already exist. The seed uses `ON CONFLICT DO NOTHING`; changing these environment variables does **not** reset an existing admin password. Do not run `npm run admin:reset` or change credentials without explicit approval.

Adding or changing environment variables can restart/redeploy the service. Because automatic deploys from `main` are enabled, do not merge this PR or save production environment changes until the owner has approved the production maintenance window and reviewed the values privately.

After the backend is deployed, configure the Render health-check path as `/api/health`. The endpoint performs `SELECT 1` and returns HTTP 503 when PostgreSQL is unavailable.

## Production deployment preflight

After preparing environment values in an untracked local `.env` or a secure deployment shell, run:

```powershell
npm ci
npm run preflight:production
```

The preflight checks:

- `NODE_ENV=production`.
- `DATABASE_URL` has a PostgreSQL URL scheme, host, username, password, and database name.
- `JWT_SECRET` is at least 32 characters and is not an obvious example/placeholder value.
- `ADMIN_EMAIL` and `ADMIN_PASSWORD` are either both absent or both valid when supplied for first-time admin seeding. If both are absent, the command warns that an existing admin must already exist or the one-time `npm run admin:setup` command must be run securely.
- Google OAuth variables are either all unset or all set with an HTTPS `GOOGLE_REDIRECT_URI`.
- Optional `PORT` and `TRUST_PROXY_HOPS` values are in range.

The command never prints environment values. A pass only confirms configuration shape: it does not connect to PostgreSQL, validate credentials, run migrations, verify OAuth credentials, perform an end-to-end test, or deploy the application. A successful `/api/health` check and the release checklist below are still required.

## Database access and allowlist

- Application-to-database traffic should use the Internal Database URL from the Render service in the same region.
- The database external IP allowlist currently contains one restricted /32 entry (rechecked 2026-12-05); the hosted Render MCP connection still cannot reach it. Do not broaden the allowlist to 0.0.0.0/0. The hosted Render MCP connection cannot reach it because its source IP is not currently allowlistable.
- Do **not** set the database allowlist to `0.0.0.0/0`.
- For a local Windows backup, use the External Database URL only in an untracked local `.env`, and allowlist only the computer's current public IPv4 address as a `/32` temporarily. Remove that temporary entry after the backup. Alternatively, run the Render MCP connection locally from an allowlisted machine.
- Never print connection URLs in terminal output or commit a real `.env`.

## Local validation

Use Node.js 24 LTS (matching the PR CI configuration) and run:

```powershell
npm ci
npm run check
npm test
```

The latest verified GitHub Actions run is [#46224176093](https://github.com/kyawhtetcreative-studio/htet-kabar/actions/runs/46224176093) on 2026-11-29: `npm ci`, `npm run check`, and `npm test` passed with **100 passed, 0 failed, 0 skipped**. The ephemeral PostgreSQL 16 integration suite includes website-settings audit entries, verifies image URLs/data are excluded from audit snapshots, and never connects to the Render production database.

## Database migration tracking

- `database/schema.sql` is a consolidated reference snapshot for a fresh database. It is not the production upgrade path; use the numbered, checksum-tracked migration files for existing databases.
- CI executes the reference snapshot in a disposable PostgreSQL schema and verifies the final table set, receipt column types, and audit constraints. This catches drift between the snapshot and the runtime migrations without touching the application test schema or production data.
- The server applies the numbered files in database/migrations before opening the HTTP listener. A migration failure stops startup; the application does not serve API traffic with a partially migrated schema.
- The runner stores version, filename, SHA-256 checksum, and applied_at in PostgreSQL table schema_migrations.
- A session-level PostgreSQL advisory lock serializes migration runs across server instances and the CLI. Each migration and its ledger entry are committed in one transaction.
- Existing databases that have no ledger will run the idempotent migrations 001–008 once and then record their checksums. The runner does not drop tables or truncate customer/order/payment data.
- To apply pending migrations manually, run npm run db:migrate with DATABASE_URL set in an untracked local .env. Confirm the target database first. For production, take and verify a backup and obtain release approval before running this command.
- Never edit or rename a migration after it has been recorded. Add a new, higher-numbered migration; checksum drift or a missing applied file causes startup to fail with an actionable error.
- The integration test confirms all eight current migrations are recorded and a second run skips them. CI uses only its disposable PostgreSQL database, never the Render database.

## Backup and recovery

The PR adds:

- `npm run db:backup`: creates a timestamped PostgreSQL custom-format archive and verifies it with `pg_restore --list`.
- `npm run db:restore`: guarded restore utility requiring `ALLOW_DATABASE_RESTORE=YES` and an exact target database-name confirmation.

Requirements and safeguards:

1. Install PostgreSQL 18 client tools (`pg_dump` and `pg_restore`) or a compatible newer version.
2. Set `DATABASE_URL` only in a local, untracked `.env`.
3. Run `npm run db:backup` and confirm the archive is non-empty and passes the archive-list check.
4. Move the backup to encrypted storage outside the repository and restrict access. Do not commit backups.
5. Rehearse restore only against a separate disposable test database. Never use the production database as a restore target during a rehearsal.
6. Record the backup timestamp, archive checksum, and restore-test result without recording credentials or customer data.

The current Free PostgreSQL plan does not provide a durable production backup/retention guarantee and expires on 2026-12-21. Upgrade or migrate to a suitable paid database and verify backup retention before storing live customer, order, payment, or receipt data. No live backup or restore rehearsal is claimed by this runbook.

## Catalog and payment-account audit history

- Admin service create/update/deactivate and payment-account create/update/deactivate operations are recorded in `admin_audit_logs` in the same database transaction as the underlying change.
- The audit snapshot stores service/package names and prices. Payment-account snapshots store only the last four characters of the account number; they never store the full receiving account number.
- Migration 006 extends service and payment-account audit constraints; migration 007 adds website-settings audit support; migration 008 makes audit history append-only. The checksum-verifying runner applies them once. For manually managed SQL environments, apply migrations 005, 006, 007, and 008 in order.
- Repeated no-op updates/deactivations do not create duplicate audit entries. Audit insert failures roll back the associated admin change.

## Website settings audit history

- Admin updates to brand name, logo, announcement, post title/body, and post image are written to admin_audit_logs in the same PostgreSQL transaction as the setting changes.
- The update route validates an allowlist of keys and string values, enforces field-specific limits, accepts only credential-free HTTPS image URLs or canonical PNG/JPEG/WebP data URLs, and checks uploaded image signatures and the 1 MiB binary limit.
- Image audit snapshots record only whether an image is present, its source type, and its text length. They never store remote URLs, query parameters, base64 data, or image bytes. Text settings are included in before/after snapshots because they are public website content.
- Partial updates are supported; unchanged values do not produce duplicate audit entries. A table lock serializes concurrent site-settings writes, and an audit insert failure rolls the whole settings update back.
- Migration 007 extends the audit action/entity constraints without deleting existing audit history.

## Audit log integrity

- Migration 008 adds PostgreSQL triggers that reject UPDATE and DELETE on individual audit rows and reject TRUNCATE of the audit table.
- The audit-log foreign key now uses ON DELETE RESTRICT, so an administrator identity cannot be deleted while historical audit records reference it. Retain or deactivate administrator accounts rather than deleting identities with audit history.
- Audit inserts remain available to the application and are written in the same transaction as the administrative change. If an audit insert fails, the associated mutation rolls back.
- Both the fresh-database reference snapshot and the numbered migration path are integration-tested for UPDATE, DELETE, TRUNCATE, and administrator-deletion protection.
- This is defense against accidental or ordinary SQL mutation, not protection against a database owner or superuser deliberately disabling triggers or altering schema. Restrict database-owner credentials and keep encrypted backups outside the application account.

## Payment and order safety

- Payment verification is manual. A transaction reference or uploaded receipt is evidence only; it must never auto-approve a payment.
- Admin approval is the only path that marks a payment as paid.
- Order transitions to approved/completed require the payment status to be paid.
- Use synthetic test records for end-to-end testing. Do not inspect or reuse real customer/payment records for tests.

## Release checklist

Before a production release:

- [ ] Owner approves the maintenance/release window.
- [ ] Existing Render service and database are confirmed; do not create a duplicate Blueprint stack.
- [ ] `DATABASE_URL` uses the Internal Database URL and `JWT_SECRET` is present and sufficiently random.
- [ ] Admin account seeding is understood; existing credentials are not overwritten.
- [ ] `npm run preflight:production`, `npm run check`, and `npm test` pass on the exact release commit.
- [ ] `schema_migrations` contains all expected versions and the runner reports no checksum drift.
- [ ] Database backup is created, stored securely, and its archive listing is verified.
- [ ] A restore rehearsal has succeeded on a separate test database.
- [ ] Render health check is set to `/api/health`.
- [ ] Admin login, dashboard, order submission, payment submission, and manual approval are tested with synthetic data.
- [ ] Security review and rollback plan are complete.
- [ ] Production deployment is explicitly approved.

## AI agent integration status

Gemini AI and n8n integration, agent permissions, tool execution, and the Admin AI Control Center are **planned, not implemented or verified** in this run. The proposed security boundaries, task lifecycle, data model, API surface, and rollout sequence are documented in `docs/ai-agent-architecture.md`; that file is a design proposal only. Implement agents only after the backend/database and release foundations are stable. Require explicit admin approval for payments, refunds, credential changes, destructive database actions, and production deployments.


## JWT session role separation

- The admin cookie `hk_admin` accepts only HS256-signed claims containing a positive integer `adminId`, with no `customerId` or mobile `tokenType` claim.
- The web customer cookie `hk_customer` accepts only HS256-signed claims containing a positive integer `customerId`, with no `adminId` and no mobile `tokenType` claim.
- These checks prevent a valid customer or mobile access token from being copied into the admin cookie, and prevent an admin token from being reused as a customer cookie.
- Existing web admin and Google customer sessions keep their current claim shape, so this guard does not require a forced logout. Tokens remain signed with the private `JWT_SECRET`; never expose or reuse that secret outside the server.
- Keep role-separation tests in `test/auth-claims.test.js` and the PostgreSQL integration suite. Any future token format or provider must update the guards and tests deliberately.

## Google OAuth PKCE

- The Google authorization request uses PKCE with the `S256` challenge method. The verifier is stored only in a short-lived, HttpOnly, SameSite=Lax cookie and is sent to Google's token endpoint during code exchange.
- The state and verifier cookies are cleared on every callback path, including denied or malformed callbacks. The callback response is marked `Cache-Control: no-store`.
- Keep Google client credentials in Render environment variables. Never put the verifier, authorization code, client secret, or access token in logs or URLs.
- PKCE supplements the existing one-time state cookie; it does not replace state validation.


## Live status recheck (2026-12-05)

The following facts were rechecked against the Render workspace on 2026-12-05. This section supersedes older status observations above where they differ:

- The existing htet-kabar Node web service is still on the Oregon Free plan, deploys main automatically, and remains unsuspended. Its configured build command is npm install, start command is npm run start, and its health-check path is unset.
- The latest deployment attempts are still failing. On 2026-12-04, commits b71055e and 24ac988 built successfully, but the application exited during startup. Logs explicitly state that DATABASE_URL and JWT_SECRET are not configured.
- The application then entered static-preview mode and logged that it was listening on port 10000, but Render subsequently reported a port-scan timeout. Treat the service as unavailable for database-backed customer/admin operations; do not treat a static preview or a health endpoint from an older deployment as production readiness.
- The last deployment marked live is still commit 29a4ab4 from 2026-11-20. No deployment was triggered by this status check.
- The PostgreSQL 18 database htet_kabar_db remains available in Oregon on the Free plan and expires on 2026-12-21 04:26 UTC. Its external IP allowlist has one restricted /32 entry; the hosted Render MCP connection still cannot connect because its source is not allowed. Keep the database private. Use the Render service's same-region Internal Database URL for application traffic.
- GitHub Actions run [#154](https://github.com/kyawhtetcreative-studio/htet-kabar/actions/runs/47033879584) for the current PR head completed successfully. This verifies CI against ephemeral PostgreSQL, not the Render database.
- A GitHub Advanced Security review comment dated 2026-12-03 reports more than 20 potential CodeQL findings in the PR. The individual alerts have not yet been retrieved and triaged. Do not interpret the comment as proof that every finding is exploitable, but keep security review open and do not release until each alert is dispositioned.
- The Render build log reported 'found 0 vulnerabilities' for the dependency install on 2026-12-04. This is an npm install audit result only; it does not replace CodeQL review, application security testing, or a production security assessment.

### Current required owner actions

1. In the Render service Environment page, configure the existing database's Internal Database URL as DATABASE_URL and a private random JWT_SECRET of at least 32 characters. Do not paste either value into chat or Git.
2. Confirm an existing admin account or perform the documented first-time admin setup securely. Do not reset an existing password as part of this work.
3. Decide on a paid PostgreSQL plan or a controlled migration before the 2026-12-21 expiry. Take an encrypted backup and verify a restore against a separate test database before relying on this database for real customer/order/payment records.
4. Review and disposition every CodeQL alert before merging.
5. After the owner approves the release window, configure the existing service to use npm ci, npm start, and health check /api/health; verify the exact release commit and live database-backed health response. Do not apply the repository's Singapore Blueprint to the existing Oregon resources.

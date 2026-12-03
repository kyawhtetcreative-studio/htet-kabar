# HTET KABAR database expiry, backup, and restore runbook

Date: 2026-12-03  
Target database: Render PostgreSQL `htet_kabar_db`  
Known expiry date: **2026-12-21** (verify current status in Render before acting)

## Purpose and safety

The Render database is on a time-limited Free instance. A verified backup must be obtained before expiry or any plan change. This document is an operational procedure, not evidence that a backup has already been taken.

- Do not run migrations, restore, reset admin credentials, or change production environment variables as part of the backup.
- Do not paste a database URL, password, OAuth secret, JWT secret, or customer data into ChatGPT, GitHub issues, commits, or screenshots.
- Do not commit `.env`, `.dump`, SQL exports, receipt images, or customer exports. Keep backups outside the repository and encrypt storage at rest.
- Use the Render **External Database URL** from the database dashboard for a client outside Render. Never use the internal URL from a local computer.
- Confirm the database name is exactly `htet_kabar_db` before starting. If the database name, status, or expiry differs, stop and reassess.
- A backup file is not considered verified until its archive listing succeeds and a restore rehearsal into a separate disposable database completes.

## Phase A — capture a backup (Windows PowerShell)

1. In Render Dashboard, open the HTET KABAR PostgreSQL database and copy its **External Database URL**. Do not share it.
2. Install PostgreSQL client tools (`pg_dump` and `pg_restore`) matching or newer than the server major version. Confirm both commands are available in PowerShell:
   ```powershell
   pg_dump --version
   pg_restore --version
   ```
3. From the project directory, create a private backup directory outside the repository:
   ```powershell
   $backupDir = Join-Path $env:USERPROFILE "HTET-KABAR-Backups"
   New-Item -ItemType Directory -Force -Path $backupDir | Out-Null
   ```
4. Enter the connection URL through a secure prompt, run the existing backup script, and clear the environment variable immediately afterward. Replace no values in the URL; use the exact External Database URL from Render.
   ```powershell
   $secureUrl = Read-Host "Render External Database URL" -AsSecureString
   $ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secureUrl)
   try {
     $env:DATABASE_URL = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr)
     $stamp = Get-Date -Format "yyyyMMdd-HHmmss"
     $dump = Join-Path $backupDir "htet-kabar-$stamp.dump"
     npm run db:backup -- --output $dump
     if ($LASTEXITCODE -ne 0) { throw "Backup command failed; do not proceed." }
     Get-FileHash -Algorithm SHA256 $dump
   }
   finally {
     Remove-Item Env:DATABASE_URL -ErrorAction SilentlyContinue
     if ($ptr -ne [IntPtr]::Zero) {
       [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr)
     }
     $secureUrl = $null
   }
   ```
5. Confirm the script reports that the custom archive listing was verified. Save the SHA-256 output separately. If the script fails, preserve the error text without exposing credentials and retry only after diagnosing it.
6. Copy the dump to a second encrypted storage location (for example, an encrypted external drive or encrypted cloud vault). Verify the copied file hash matches. Do not rely on a GitHub repository or an expiring Actions artifact as the only backup.

**TLS note:** the current backup helper maps provider URLs to `sslmode=require`, which encrypts the connection but does not verify the server certificate identity. Before treating the transfer as fully verified, confirm Render's current supported CA/SSL configuration and use certificate verification where supported. Do not silently weaken or alter production TLS settings during this backup.

## Phase B — restore rehearsal (separate disposable PostgreSQL only)

1. Provision a separate temporary PostgreSQL database/server for the rehearsal. It must not be the Render production database and must contain no customer data that needs preserving.
2. Create an empty database named exactly `htet_kabar_restore_test` on that disposable server.
3. Set `DATABASE_URL` to that disposable test database URL only. Never use the Render production URL for this phase.
4. Run:
   ```powershell
   $env:ALLOW_DATABASE_RESTORE = "YES"
   npm run db:restore -- --file "C:\path\to\verified\htet-kabar-backup.dump" --confirm-database "htet_kabar_restore_test"
   Remove-Item Env:ALLOW_DATABASE_RESTORE -ErrorAction SilentlyContinue
   Remove-Item Env:DATABASE_URL -ErrorAction SilentlyContinue
   ```
   The restore script drops existing objects in the target database before restoring. Use only the newly created disposable database. If the target database name does not match exactly, stop.
5. Verify the restored schema and record counts for key tables (services, customers, orders, payments, payment_accounts, admins) against the source using read-only queries. Do not publish the resulting customer/order/payment values; record only whether counts and integrity checks match.
6. Keep the original backup unchanged. Record the backup timestamp, SHA-256, PostgreSQL client version, rehearsal database identity, and pass/fail outcome.

## Phase C — before 2026-12-21

- Confirm with Render whether the current database will expire, be suspended, or be deleted, and whether upgrading or transferring to a paid instance changes the expiry.
- Choose the destination database/provider and region; ensure it is compatible with the app and supports reliable backups.
- Take a fresh backup immediately before any migration/cutover.
- Restore into the destination as a rehearsal first; verify schema, row counts, and application smoke tests.
- Only after the owner explicitly approves a cutover: update the production `DATABASE_URL` through the hosting dashboard's secret manager, run reviewed migrations in order, verify health and order/payment workflows, and retain the old database/backup until acceptance.
- Never use the restore script against the live database as a migration or cutover shortcut.

## Completion record

Fill this in outside GitHub (do not add secrets or database dumps to this repository):

- Backup timestamp:
- Backup file size:
- SHA-256:
- Archive listing verified: yes/no
- Second encrypted copy verified: yes/no
- Restore rehearsal completed: yes/no
- Rehearsal checks passed: yes/no
- Destination plan and owner approval:

# Agent instructions — HTET KABAR

## Project boundaries
- This repository is HTET KABAR only. Do not mix in Finance Manager or May Kalay code.
- Preserve the existing Node.js/Express + PostgreSQL application. PHP 8.3 may be added alongside Node.js only when specifically requested; never remove or replace Node.js.
- Customer Orders, Payment Records, admin accounts, and production data are critical.

## Safety rules
- Never connect to, modify, migrate, reset, seed, truncate, or delete production databases during routine coding.
- Never run destructive SQL, database migrations, deployment commands, or production environment changes without explicit approval in the current task.
- Before any approved production database change, require a verified restorable backup and a documented rollback plan.
- Do not change existing authentication, payment review, order tracking, or admin authorization behavior without tests and explicit task scope.
- Never print, copy, commit, or expose .env values, credentials, API keys, JWT secrets, database URLs, or payment data.
- Do not commit .env files, dumps, backups, customer data, or logs containing personal information.

## Workflow
- Work only on a feature branch. Inspect git status and existing changes before editing; preserve user changes.
- Make the smallest additive change possible. Do not rewrite files wholesale when a targeted patch is sufficient.
- Run relevant tests and syntax checks. Report commands, results, risks, and files changed.
- Do not merge to main or deploy. Open a pull request for review.

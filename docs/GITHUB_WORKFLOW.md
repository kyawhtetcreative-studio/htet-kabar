# GitHub-first project workflow

## Canonical source
- Keep application source code, documentation, database schema, migrations, tests, and non-sensitive example data in this repository.
- Make changes on a feature branch, run checks, and review the diff before merging to `main`.
- Keep project decisions and setup instructions in version-controlled Markdown files so work can continue from another computer.

## Never commit
- `.env` files, API keys, OAuth client secrets, JWT secrets, passwords, access tokens, private keys, or session cookies.
- Production database dumps, customer names/phone numbers/addresses, order records, payment proofs, transaction references, or other personal/payment data.
- Real admin credentials or unredacted logs/screenshots containing secrets.

## Production data and backups
- Customer orders and payment records belong in the protected production PostgreSQL database, not in Git history.
- Use the database provider's encrypted backup/restore facilities and test restores. Keep backup access separate from GitHub.
- Do not use this public repository as a database or file store for customer data.
- Before schema changes or deployments, take and verify a database backup. Do not run destructive migrations against production without a reviewed migration and a verified restore point.

## Repository visibility
This repository is currently public. Treat every committed file as publicly readable. If private source code is required, change repository visibility deliberately in GitHub settings and review the repository for previously committed secrets; deleting a secret from the latest commit does not remove it from Git history.

## Local development
- Keep secrets in an untracked local `.env` file or hosting-provider secret settings.
- Commit a sanitized `.env.example` containing placeholders only.
- Never paste secrets into ChatGPT, issues, pull requests, or commit messages.

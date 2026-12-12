# HTET KABAR Security Policy

## Project status

HTET KABAR is a pre-release digital-services platform. Do not assume that a deployment is production-ready merely because the website responds. Production use requires a verified database backup and restore rehearsal, configured secrets, HTTPS, and end-to-end security testing.

## Supported versions

| Version | Security support |
| --- | --- |
| Current `main` branch | Best-effort security fixes during development |
| Older commits and branches | Not supported; upgrade to the reviewed current release |

There is no separately certified production release at this time.

## Reporting a vulnerability

Do not publish exploitable details, credentials, customer information, payment references, database URLs, or proof-of-payment images in a public issue.

Use GitHub's **Private vulnerability reporting** for this repository when enabled. If it is unavailable, contact the repository maintainer privately through a verified contact channel listed on the project's official website. Include:
- affected commit, route, component, or deployment;
- impact and prerequisites;
- safe reproduction steps that do not access another person's data;
- suggested mitigation, if known.

Please allow the maintainer reasonable time to investigate and coordinate a fix before public disclosure. Do not test against live customer accounts or production data without explicit authorization.

## Security boundaries and operational requirements

- Never commit passwords, API keys, OAuth secrets, JWT secrets, database URLs, access tokens, or private customer/payment data.
- Keep admin credentials separate from hosting-provider account credentials. Store secrets only in the hosting provider's secret/environment settings.
- Admin and customer authentication must use server-validated sessions/tokens and appropriately scoped HttpOnly cookies. Cookie-authenticated state-changing routes must enforce same-origin/CSRF protections and authorization checks.
- Validate all input on the server, use parameterized SQL, apply rate limits to authentication and sensitive lookup/submission routes, and avoid exposing internal errors or private records.
- Payment verification is manual. An administrator must inspect the submitted transaction details and explicitly approve or reject the payment. A submitted reference or receipt is not proof of a verified payment.
- Store payment proof privately if uploads are enabled. Do not expose public object URLs or accept unbounded/unvalidated files.
- Before database migrations, credential changes, or risky production operations, create a restorable backup and verify it in an isolated environment. Never broaden database network access to `0.0.0.0/0`.
- Review deployment configuration and logs for missing secrets, failed health checks, and accidental disclosure before enabling customer traffic.

## Current production-readiness limitations

The project must not be represented as production-ready until the deployment has valid database and application secrets, backup/restore has been demonstrated, migrations have been reviewed against a copy of real schema/data, and customer order, payment submission, manual review, admin authorization, and tracking flows have passed end-to-end tests.

# HTET KABAR — Cloud development

This repository is designed to be edited in GitHub Codespaces so the project source stays in GitHub and does not need to be stored on a personal computer.

## Open the cloud workspace

1. Sign in to GitHub.
2. Open the repository: https://github.com/kyawhtetcreative-studio/htet-kabar
3. Select the required branch (use the integration branch while mobile work is under review).
4. Select **Code → Codespaces → Create codespace on this branch**.
5. Wait for the workspace setup to finish. The dev container runs `npm ci` automatically.
6. In the Codespaces terminal, run `npm run dev`. Open the forwarded port 3000 preview.

Codespaces entry point: https://github.com/codespaces

## Safety rules

- Use a feature branch or the integration branch. Do not develop directly on `main`.
- Never commit `.env`, database URLs, OAuth client secrets, JWT secrets, passwords, payment credentials, customer exports, database dumps, or receipt images.
- Do not connect Codespaces to the live Render database for routine development.
- Use GitHub Actions' disposable PostgreSQL service for automated database integration tests.
- Do not run `npm run db:migrate`, `npm run db:restore`, admin reset/setup commands, or production deployment commands against a live environment unless a separately reviewed operational change has been approved.
- Keep production customer orders and payment records in the hosted database, not GitHub.
- Codespaces are temporary development environments. Commit and push changes to GitHub regularly; do not rely on the workspace filesystem as permanent storage.

## What runs in this Codespace

- Node.js 24 is provided by the dev container.
- Dependencies are installed using the committed lockfile via `npm ci`.
- Port 3000 is forwarded for the web preview.
- The repository does not inject production secrets or a production database connection.
- PostgreSQL integration tests run in GitHub Actions using an isolated ephemeral PostgreSQL 16 service. For a developer-run database test, use a separate disposable database only.

## Android builds

Use the repository's GitHub Actions Android workflow to build the Flutter debug APK in the cloud. The APK artifact is downloadable from the completed workflow run's **Artifacts** section. A debug APK is for testing only; production distribution requires a release build, signing configuration, and a reviewed release process.

Workflow: https://github.com/kyawhtetcreative-studio/htet-kabar/actions/workflows/mobile-android.yml

## Current project workflow

- Source of truth: GitHub repository and reviewed commits.
- Cloud editor: GitHub Codespaces.
- Automated checks: GitHub Actions.
- Hosted website/API: Render.
- Persistent customer/order/payment data: hosted PostgreSQL.

A successful Codespaces preview or CI run does not mean the production service is deployed or production-ready.

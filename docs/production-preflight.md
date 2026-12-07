# HTET KABAR Production Preflight

This document records the verified production configuration as of 2026-12-07.
It is an operational checklist, not authorization to change production.

## Existing Render service (do not replace with a Blueprint blindly)

The existing service is `htet-kabar` in the Oregon region:

- Service ID: `srv-dbvcqphsrm7s73c406gg`
- Repository: `kyawhtetcreative-studio/htet-kabar`
- Branch: `main`
- Auto deploy: enabled on commit
- Build command: `npm install`
- Start command: `npm run start`
- Health check path: currently unset
- Public URL: `https://htet-kabar.onrender.com`

The repository's current `render.yaml` describes a differently named service and database in Singapore, uses `npm ci` / `npm start`, and disables automatic deploys. Treat it as a proposed Blueprint, **not** a description of the existing production resources. Do not sync/apply it without reviewing the generated plan: it may create separate resources rather than repair the existing Oregon service.

## Verified failure and code fix

The 2026-12-05 Render logs show the main-branch process falling back to static preview because required database/admin configuration was missing. The same logs include a JavaScript syntax error in the main-branch health route. The fix is isolated in branch `fix/health-route-literal-newlines-20261206` (commit `108cfd36240f0014d2b02c39b6f82c915d4199d6`).

The fix branch's pull-request CI run #217 completed successfully. The fix is not on `main` and has not been deployed to production.

## Required release gates

1. Review and merge the health-route fix only after checking the PR diff and required checks. Merging to `main` triggers the existing Render auto-deploy configuration.
2. In the existing Render service's Environment page, configure `DATABASE_URL` using the **internal connection string** of the existing Oregon PostgreSQL database and set a cryptographically random `JWT_SECRET`. Never put secret values in Git, issue comments, or chat.
3. Confirm the existing admin account and password setup through the approved secure process. Do not reset or replace credentials as part of this checklist.
4. Before running migrations or changing database plans, take a database backup and verify that a restore can be performed against a separate test database.
5. Configure the service health check to `/api/health` only after the corrected application is deployed and the endpoint has been verified. The route returns HTTP 503 when the database query fails.
6. Verify `/api/health`, `/api/services`, admin authentication, and a complete test order/payment-review/tracking flow using non-production test data before announcing readiness.

## Database continuity warning

The existing PostgreSQL resource was reported by Render as a Free plan resource with an expiry on 2026-12-21. Re-check its current status and exact expiry in Render before acting. Do not assume a plan change, backup retention, or migration has happened. Preserve the existing database and customer/order/payment records; never delete or recreate it as a troubleshooting shortcut.

## Manual payment policy

Payment proof and transaction references are reviewed by an administrator. No application response or customer-facing message may claim that a transfer has been automatically verified.

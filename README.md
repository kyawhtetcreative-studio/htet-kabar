# HTET KABAR

Burmese-language digital services catalog, customer order/payment submission, tracking, and admin management platform.

## Features
- Burmese customer-facing service and package catalog
- Customer order submission with server-side service/package/price validation
- Manual payment details and transaction reference submission (payments are not automatically verified)
- Order tracking using order code + phone number
- Admin authentication, service/package management, site settings, order review, and payment approve/reject
- PostgreSQL persistence, bcrypt password hashes, expiring HttpOnly admin cookies, login/order/payment rate limits, security headers, and same-origin checks on cookie-authenticated requests

## Local setup
1. Install Node.js 18+.
2. Copy `.env.example` to `.env` and set values locally.
3. Create a PostgreSQL database and set `DATABASE_URL`.
4. Generate a `JWT_SECRET` with at least 32 characters.
5. Set `ADMIN_EMAIL` and a strong `ADMIN_PASSWORD` before first startup. Admin creation is seeded once; changing these environment variables later does not automatically change an existing admin password.
6. Run `npm ci`, then `npm start`.
7. Open `http://localhost:10000` (or the configured `PORT`). Admin control panel: `/admin`.

## Existing Render deployment (read before changing infrastructure)

The repository is connected to an **already-created Render Web Service**. Do not follow the Blueprint instructions below as if they update that service.

- Existing service: `htet-kabar` — [Render service dashboard](https://dashboard.render.com/web/srv-dbvcqphsrm7s73c406gg)
- Public service URL: https://htet-kabar.onrender.com
- Git branch: `main`; automatic deploy on commit is enabled. Merging/pushing to `main` can therefore start a production deployment.
- Region: Oregon; service plan: Free.
- Current service build command: `npm install`; start command: `npm run start`.
- The existing service currently has no Render health-check path configured. Set `/api/health` only after the health route has been fixed and verified in the exact release commit.
- The connected PostgreSQL instance is a separate existing Oregon resource. Its Free instance is scheduled to expire on **2026-12-21**; confirm its current state and plan in the [database dashboard](https://dashboard.render.com/d/dpg-dc0hr0ks728c73aat6k0-a).
- Latest application logs inspected on 2026-12-11 showed the service starting in static-preview mode because `DATABASE_URL` and `JWT_SECRET` were missing. API/database features must be treated as unavailable until a live health check proves otherwise.

### Critical: do not create a second stack accidentally

The root `render.yaml` currently describes a **different Singapore web service and database**. It does not describe the existing Oregon service above. Do not select **New → Blueprint** for this repository unless a separate Singapore stack is intentionally required and its cost/data implications have been reviewed.

### Safe production recovery sequence

1. **Back up first.** Before changing environment variables, running migrations, or deploying backend integration, create a PostgreSQL custom-format backup (`pg_dump -Fc`), validate it with `pg_restore --list`, and rehearse a restore into a separate non-production database.
2. The current database external IP allowlist was reported empty. For a local backup, allow only the backup computer's current public IPv4 as a temporary `/32`; never use `0.0.0.0/0`. Remove the temporary entry after the backup. Prefer the existing service's internal database URL for app-to-database traffic in the same region.
3. If the backup/restore rehearsal succeeds and the database plan/retention is suitable, configure `DATABASE_URL` and a newly generated private `JWT_SECRET` (at least 32 characters) in the existing service's Render Environment. Set `NODE_ENV=production`. Configure `ADMIN_EMAIL` and `ADMIN_PASSWORD` only for the intended initial admin bootstrap; use the documented admin setup/reset command for later password changes.
4. Review the exact GitHub commit that Render will deploy. Because auto-deploy is enabled on `main`, do not merge a PR until its CI, security review, database compatibility, and deployment impact are accepted.
5. After deployment, verify `/api/health` returns HTTP 200 with the database connected, then test admin login, service/catalog reads, a test customer order, payment submission, manual admin approval/rejection, and customer tracking using test data only.

Never paste database URLs, passwords, OAuth secrets, or JWT secrets into chat, GitHub issues, source files, or screenshots. Do not broaden database network access to all IP addresses.

## Admin
- Admin URL: `/admin`
- Login uses email and password; password hashes are bcrypt.
- Admin endpoints require a valid HttpOnly cookie.
- Admin mutation and order/payment submission endpoints check same-origin requests.
- Customer tracking is rate-limited (20 attempts per IP per 15 minutes) and validates order code format before database lookup.
- Keep admin access private; logout when finished.

## API summary
- `GET /api/health`
- `GET /api/services`
- `POST /api/orders`
- `POST /api/orders/:code/payment`
- `GET /api/orders/:code?phone=...`
- `POST /api/admin/login`, `POST /api/admin/logout`, `GET /api/admin/me`
- Admin services: `GET/POST /api/admin/services`, `PUT/DELETE /api/admin/services/:id`
- Admin orders/payments/settings: `GET /api/admin/orders`, `GET /api/admin/payments`, `PATCH /api/admin/orders/:id/status`, `PATCH /api/admin/payments/:id/review`, `GET/PUT /api/admin/site-settings`

## Validation
- `npm run check` runs syntax checks for `server.js` and `public/app.js`.
- GitHub Actions runs `npm ci` and `npm run check` on pushes and pull requests to `main`. A full lockfile is checked in so CI and local installs can use reproducible dependency versions.
- Syntax checks are not a substitute for an end-to-end test against a configured PostgreSQL database and deployed service.

## Operations / backup
- Payment confirmation is manual: inspect the payment details in Admin and approve or reject; no automatic payment verification is claimed.
- Before database maintenance or risky changes, take a PostgreSQL backup using your provider's backup facility or `pg_dump`, and verify you can restore it.
- Deployment smoke test, live domain verification, database backup/restore rehearsal, and production security review are still pending.

## Supabase setup
1. In Supabase, open SQL Editor and run `database/migrations/001_admin_auth.sql`, then `database/migrations/002_payment_integrity.sql`. These migrations only create missing tables and indexes; they do not delete or truncate orders, payments, customers, or services. The payment migration prevents an order from having more than one pending payment record.
2. In the hosting provider, set `DATABASE_URL` to the Supabase PostgreSQL connection string. Supabase/direct or pooler URLs that use SSL are supported.
3. Set a random `JWT_SECRET` with at least 32 characters.
4. Set `NODE_ENV=production`.
5. Restart the Node service after the environment values are saved.

## Admin account setup/reset
The server does not contain a default password and never prints one.

- Initial setup: set `ADMIN_EMAIL` and a strong `ADMIN_PASSWORD` locally or in the deployment shell, then run `npm run admin:setup`.
- Password reset: set `ADMIN_EMAIL` and the replacement `ADMIN_PASSWORD`, then run `npm run admin:reset`.
- `setup` creates the account only when it does not already exist. `reset` changes only that account's password hash.
- A password must contain at least 12 characters. Keep `ADMIN_PASSWORD` in environment/secrets, not in source files or SQL.
- Existing startup seeding creates an account only when `ADMIN_EMAIL` and `ADMIN_PASSWORD` are configured; it does not reset an existing account.

## Customer Google OAuth Login
- Customer sign-in is implemented with Google OAuth authorization code flow; Google login remains disabled until the OAuth credentials are configured in Render.
- Create a Google OAuth client in Google Cloud Console. Authorized redirect URI must exactly match `GOOGLE_REDIRECT_URI` (for production, e.g. `https://YOUR_DOMAIN/auth/google/callback`).
- Set `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and `GOOGLE_REDIRECT_URI` in Render Environment. Never commit these values.
- OAuth state is stored in a short-lived HttpOnly cookie and checked at callback. Email must be verified by Google. Customer sessions use HttpOnly, SameSite=Lax cookies, and Secure in production. Customer accounts are stored in PostgreSQL by provider ID.
- Customer endpoints: `GET /api/customer/me`, `POST /api/customer/logout`. Google login start: `/auth/google/start`.
- Facebook login is not included in this milestone; it requires a separate Meta app and OAuth setup.

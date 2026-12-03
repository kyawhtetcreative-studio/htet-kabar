# HTET KABAR Flutter Android customer app

This directory contains the Flutter customer-app source copied to the isolated integration branch for review. The `/api/v1` mobile routes and native Google ID-token exchange are implemented on the integration branch. Production OAuth configuration, real Google sign-in/device E2E, and signed release builds are still pending. The Android host project is generated in CI using Flutter 3.50.1 and package ID `com.htetkabar.app`.

## Customer features (implemented on the integration branch; production setup pending)

- Burmese / English language toggle
- Public service and package catalog from `/api/v1/services`
- Google customer sign-in using the Web OAuth client ID returned by `/api/v1/mobile-config`
- Secure local storage for short-lived access and rotating refresh tokens
- Customer-owned order submission and order history
- Payment transaction-detail submission; approval remains manual in the web admin dashboard

## Build

Push changes to `integration/pr1-pr2-review-20261203` or run the **HTET KABAR Android APK** workflow manually in GitHub Actions. The workflow generates the Android platform host, resolves Flutter packages, analyzes the Dart source, builds a debug APK, and publishes it as an Actions artifact.

The source-only layout is intentional. CI generates the native Android project rather than committing generated Gradle files. The local workstation currently has no Flutter SDK on PATH, so Flutter analysis and APK builds are delegated to the Android GitHub Actions workflow.

## Google OAuth setup

Create both OAuth clients in the same Google Cloud project:

1. Android OAuth client: package name `com.htetkabar.app`, plus the debug/release signing SHA-1 values.
2. Web application OAuth client: used as Flutter `serverClientId` and as the backend ID-token audience.

The backend's `GOOGLE_WEB_CLIENT_ID` (or existing web `GOOGLE_CLIENT_ID`) is returned by the public `/api/v1/mobile-config` endpoint. The server verifies Google ID-token signatures, issuer, expiry, audience and verified email with `google-auth-library`. A Google client secret must never be placed in this app.

## Important limits

- Payment receipt image upload is not enabled yet. It requires an approved private storage bucket and server-side file validation.
- Authenticated mobile orders require reviewed migration `database/migrations/009_mobile_customer_sessions.sql`. This migration has not been applied to production.
- The app is customer-only; it contains no admin screens or admin credentials.

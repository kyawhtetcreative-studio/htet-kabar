const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const server = fs.readFileSync(path.join(root, 'server.js'), 'utf8');
const migration = fs.readFileSync(path.join(root, 'database/migrations/003_mobile_customer_sessions.sql'), 'utf8');
const apiDoc = fs.readFileSync(path.join(root, 'docs/api/API-V1.md'), 'utf8');

test('mobile migration is additive and preserves existing guest orders', () => {
  assert.match(migration, /ADD COLUMN IF NOT EXISTS customer_id INTEGER/i);
  assert.match(migration, /CREATE TABLE IF NOT EXISTS customer_sessions/i);
  assert.match(migration, /ON DELETE SET NULL/i);
  assert.doesNotMatch(migration, /\b(DROP|TRUNCATE|DELETE FROM)\b/i);
});

test('mobile config exposes only the public Google server client ID', () => {
  assert.match(server, /app\.get\('\/api\/v1\/mobile-config'/);
  assert.match(server, /googleServerClientId/);
});

test('mobile Google sign-in verifies token audience and verified email', () => {
  assert.match(server, /verifyIdToken\(\{idToken,audience\}\)/);
  assert.match(server, /profile\.email_verified!==true/);
  assert.match(server, /GOOGLE_WEB_CLIENT_ID/);
});

test('mobile sessions use short-lived access tokens and hashed rotating refresh tokens', () => {
  assert.match(server, /expiresIn:'15m'/);
  assert.match(server, /createHash\('sha256'\)/);
  assert.match(server, /replaced_by/);
  assert.match(server, /REFRESH_TOKEN_REUSED/);
});

test('mobile order reads are scoped to authenticated customer ownership', () => {
  assert.match(server, /WHERE customer_id=\$1 ORDER BY created_at DESC LIMIT \$2/);
  assert.match(server, /WHERE order_code=\$1 AND customer_id=\$2/);
  assert.match(server, /INSERT INTO orders\(order_code,customer_id,/);
});

test('mobile payment submissions remain pending for human admin review', () => {
  assert.match(server, /payment-submissions/);
  assert.match(server, /status:'pending'/);
  assert.match(apiDoc, /human admin reviews/i);
  assert.match(apiDoc, /No AI or automation can approve\/reject a payment/i);
});

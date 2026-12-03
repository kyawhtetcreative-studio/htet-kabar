const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const migration = fs.readFileSync(path.join(root, 'database/migrations/009_mobile_customer_sessions.sql'), 'utf8');
const apiDoc = fs.readFileSync(path.join(root, 'docs/api/API-V1.md'), 'utf8');
const mobileSource = fs.readFileSync(path.join(root, 'mobile/lib/api_client.dart'), 'utf8');

test('mobile customer migration is additive and preserves guest orders', () => {
  assert.match(migration, /^BEGIN;/);
  assert.match(migration, /ADD COLUMN IF NOT EXISTS customer_id INTEGER/i);
  assert.match(migration, /CREATE TABLE IF NOT EXISTS customer_sessions/i);
  assert.match(migration, /ON DELETE SET NULL/i);
  assert.match(migration, /refresh_token_hash TEXT NOT NULL UNIQUE/i);
  assert.match(migration, /COMMIT;\s*$/);
  assert.doesNotMatch(migration, /\b(DROP|TRUNCATE|DELETE FROM)\b/i);
});

test('documented mobile API contract scopes orders to authenticated customers', () => {
  assert.ok(apiDoc.includes('| POST | `/orders` | Create an order owned by the authenticated customer |'));
  assert.ok(apiDoc.includes('| GET | `/orders/{orderCode}` | Read only an order owned by that customer |'));
  assert.match(apiDoc, /customer ID/);
});

test('mobile client stores rotating credentials in secure storage', () => {
  assert.match(mobileSource, /FlutterSecureStorage/);
  assert.match(mobileSource, /hk_access_token/);
  assert.match(mobileSource, /hk_refresh_token/);
  assert.match(mobileSource, /_performRefresh/);
});

test('payment review remains manual and receipt upload is explicitly pending', () => {
  assert.match(apiDoc, /human admin reviews/i);
  assert.match(apiDoc, /No AI or automation can approve\/reject a payment/i);
  assert.match(apiDoc, /Payment receipt file upload/);
});

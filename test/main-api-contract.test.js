'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const server = fs.readFileSync(path.join(__dirname, '..', 'server.js'), 'utf8');

test('health route is present, rate limited, and uses a database probe with a 503 failure response', () => {
  assert.match(server, /const healthLimit\s*=\s*rateLimit\(/);
  assert.match(server, /app\.get\(['"]\/api\/health['"],\s*healthLimit\s*,/);
  assert.match(server, /pool\.query\(['"]SELECT 1['"]\)/);
  assert.match(server, /status\(503\)/);
  const start = server.indexOf("app.get('/api/health'");
  const end = server.indexOf("app.get('/api/services'");
  assert.ok(start >= 0 && end > start, 'health and services route boundaries must exist');
  const health = server.slice(start, end);
  assert.doesNotMatch(health, /\\n/, 'health handler must use real source newlines');
});

test('customer catalog, order submission, payment claim and tracking routes remain present', () => {
  for (const route of [
    "app.get('/api/services'",
    "app.post('/api/orders'",
    "app.post('/api/orders/:code/payment'",
    "app.get('/api/orders/:code'"
  ]) assert.ok(server.includes(route), 'missing route: ' + route);
});

test('admin auth, service CRUD, order status and manual payment review remain protected', () => {
  for (const route of [
    "app.post('/api/admin/login'",
    "app.get('/api/admin/me'",
    "app.post('/api/admin/services'",
    "app.put('/api/admin/services/:id'",
    "app.patch('/api/admin/orders/:id/status'",
    "app.patch('/api/admin/payments/:id/review'"
  ]) assert.ok(server.includes(route), 'missing route: ' + route);
  assert.match(server, /app\.patch\(['"]\/api\/admin\/payments\/:id\/review['"],\s*requireAdmin\s*,\s*sameOrigin/);
  assert.match(server, /Payment တင်ပြပြီးပါပြီ။ Admin စစ်ဆေးပြီး အတည်ပြုပါမည်။/);
});

test('startup fails closed when database or signing secret is missing', () => {
  assert.match(server, /if\(!process\.env\.DATABASE_URL\|\|!SECRET\|\|SECRET\.length<32\)/);
  assert.match(server, /process\.exit\(1\)/);
});

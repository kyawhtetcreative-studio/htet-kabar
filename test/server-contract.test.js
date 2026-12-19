const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const server = fs.readFileSync(path.join(__dirname, '..', 'server.js'), 'utf8');

const requiredRoutes = [
  ['health check', /app\.get\(['"]\/api\/health['"]/],
  ['public service catalog', /app\.get\(['"]\/api\/services['"]/],
  ['admin login', /app\.post\(['"]\/api\/admin\/login['"]/],
  ['admin logout', /app\.post\(['"]\/api\/admin\/logout['"]/],
  ['admin session', /app\.get\(['"]\/api\/admin\/me['"]/],
  ['admin service listing', /app\.get\(['"]\/api\/admin\/services['"]/],
  ['admin service creation', /app\.post\(['"]\/api\/admin\/services['"]/],
  ['customer order creation', /app\.post\(['"]\/api\/orders['"]/],
  ['payment submission', /app\.post\(['"]\/api\/orders\/:[^'"]+\/payment['"]/],
  ['order tracking', /app\.get\(['"]\/api\/orders\/:[^'"]+['"]/],
  ['admin order listing', /app\.get\(['"]\/api\/admin\/orders['"]/],
  ['admin payment listing', /app\.get\(['"]\/api\/admin\/payments['"]/],
  ['admin order status review', /app\.patch\(['"]\/api\/admin\/orders\/:[^'"]+\/status['"]/],
  ['manual payment review', /app\.patch\(['"]\/api\/admin\/payments\/:[^'"]+\/review['"]/],
  ['admin site settings', /app\.put\(['"]\/api\/admin\/site-settings['"]/],
];

for (const [name, routePattern] of requiredRoutes) {
  test(`backend contract retains ${name}`, () => {
    assert.match(server, routePattern, `Missing required route: ${name}`);
  });
}

test('admin authorization and same-origin mutation guard remain defined', () => {
  assert.match(server, /function requireAdmin\s*\(/);
  assert.match(server, /function sameOrigin\s*\(/);
});

test('admin passwords use bcrypt and payment review remains manual', () => {
  assert.match(server, /bcrypt\.compare/);
  assert.match(server, /reviewed_at/);
  assert.match(server, /payment_status/);
});

test('health endpoint reports database failure as unavailable', () => {
  assert.match(server, /status\(503\)/);
  assert.match(server, /database:'unavailable'/);
});

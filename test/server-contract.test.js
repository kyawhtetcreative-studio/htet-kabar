const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const server = fs.readFileSync(path.join(__dirname, '..', 'server.js'), 'utf8');

  assert.ok(server.includes('try{req.cookies[k]=decodeURIComponent(v.join(\'=\'));}catch'), 'cookie decode must be guarded');
  assert.match(server, /try\s*\{\s*req\.cookies\[k\]\s*=\s*decodeURIComponent\(v\.join\('=\'\)\);\s*\}\s*catch/);
  assert.match(server, /function requireAdmin\(req,res,next\)/);
  assert.match(server, /jwt\.verify\(token,SECRET\)/);
});

test('core customer and admin API routes remain present', () => {
  for (const route of [
    "app.get('/api/health'",
    "app.get('/api/services'",
    "app.post('/api/orders'",
    "app.post('/api/orders/:code/payment'",
    "app.get('/api/orders/:code'",
    "app.post('/api/admin/login'",
    "app.post('/api/admin/logout'",
    "app.get('/api/admin/me'",
    "app.get('/api/admin/services'",
    "app.post('/api/admin/services'",
    "app.put('/api/admin/services/:id'",
    "app.delete('/api/admin/services/:id'",
    "app.get('/api/admin/orders'",
    "app.get('/api/admin/payments'",
    "app.patch('/api/admin/orders/:id/status'",
    "app.patch('/api/admin/payments/:id/review'"
  ]) assert.ok(server.includes(route), 'missing route: ' + route);
});

test('payment review remains explicit and manual', () => {
  assert.match(server, /req\.body\.status\);\s*if\(!\['approved','rejected'\]/);
  assert.match(server, /Payment တင်ပြပြီးပါပြီ။ Admin စစ်ဆေးပြီး အတည်ပြုပါမည်။/);
});

'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const server = fs.readFileSync(path.join(__dirname, '..', 'server.js'), 'utf8');

test('customer authentication supports server-issued bearer access tokens', () => {
  assert.match(server, /req\.get\('authorization'\).*Bearer/i);
  assert.match(server, /claims\.sessionId/);
  assert.match(server, /customer_sessions WHERE id=\$1 AND customer_id=\$2 AND revoked_at IS NULL/);
});

test('customer order list and detail are scoped to the authenticated customer', () => {
  assert.match(server, /FROM orders WHERE customer_id=\$1 ORDER BY created_at DESC LIMIT 100/);
  assert.match(server, /WHERE order_code=\$1 AND customer_id=\$2/);
});

test('customer order creation writes the authenticated customer ID and derives price from database package', () => {
  assert.match(server, /INSERT INTO orders\(customer_id,order_code,customer_name/);
  assert.match(server, /packages\.find\(item=>item\.name===b\.packageName\)/);
  assert.match(server, /selected\.price/);
});

test('customer payment submission locks only an owned order and leaves payment pending for admin review', () => {
  assert.match(server, /SELECT \* FROM orders WHERE order_code=\$1 AND customer_id=\$2 FOR UPDATE/);
  assert.match(server, /SELECT id FROM payments WHERE order_id=\$1 AND status='pending'/);
  assert.match(server, /payment_status='submitted'/);
  assert.match(server, /Admin ကိုယ်တိုင် စစ်ဆေးပြီး အတည်ပြုပါမည်/);
});

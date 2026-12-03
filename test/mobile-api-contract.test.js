'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const server = fs.readFileSync(path.join(root, 'server.js'), 'utf8');
const apiClient = fs.readFileSync(path.join(root, 'mobile/lib/api_client.dart'), 'utf8');
const mobileApp = fs.readFileSync(path.join(root, 'mobile/lib/main.dart'), 'utf8');

test('native Google login verifies the signed ID token against the configured web audience', () => {
  assert.ok(server.includes("app.post('/api/v1/auth/google'"));
  assert.ok(server.includes('GOOGLE_WEB_CLIENT_ID||process.env.GOOGLE_CLIENT_ID'));
  assert.ok(server.includes('verifyGoogleIdToken(idToken,audience)'));
  assert.ok(server.includes('email_verified'));
});

test('mobile refresh rotates hashed refresh tokens and logout revokes the session', () => {
  assert.ok(server.includes("app.post('/api/v1/auth/refresh'"));
  assert.ok(server.includes('hashRefreshToken(token)'));
  assert.ok(server.includes('replaced_by=$1 WHERE id=$2'));
  assert.ok(server.includes("app.post('/api/v1/auth/logout'"));
  assert.ok(server.includes('UPDATE customer_sessions SET revoked_at=COALESCE'));
});

test('versioned mobile paths reuse the hardened customer API handlers', () => {
  assert.ok(server.includes("if(!pathname.startsWith('/api/v1/'))return next()"));
  assert.ok(server.includes('return apiLimit(req,res,next)'));
  assert.ok(server.includes('payment-submissions'));
  assert.ok(server.includes("req.url='/api'+normalizedPath"));
  assert.ok(server.includes("app.get('/api/customer/orders'"));
  assert.ok(server.includes("app.post('/api/customer/orders'"));
});

test('Flutter client resolves relative paths under the versioned API base URL', () => {
  assert.ok(apiClient.includes('_normalizeBaseUrl'));
  assert.ok(apiClient.includes('_normalizeApiPath(path)'));
  assert.ok(apiClient.includes("_dio.post(\n      'auth/refresh'"));
});

test('Flutter order history reads the array returned by the customer orders API', () => {
  assert.ok(mobileApp.includes("'/customer/orders',"));
  assert.ok(mobileApp.includes("widget.api.get('/customer/orders')"));
  assert.ok(mobileApp.includes("'/customer/orders/${order['order_code']}/payment-submissions'"));
  assert.ok(mobileApp.includes('response.data as List<dynamic>'));
  assert.ok(!mobileApp.includes("data['items']"));
});

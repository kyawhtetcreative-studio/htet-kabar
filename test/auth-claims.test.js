'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { isAdminSessionClaims, isCustomerSessionClaims } = require('../lib/auth-claims');

test('admin session accepts the existing admin claim shape only', () => {
  assert.equal(isAdminSessionClaims({ adminId: 7, email: 'admin@example.invalid' }), true);
  assert.equal(isAdminSessionClaims({ customerId: 7, provider: 'google' }), false);
  assert.equal(isAdminSessionClaims({ adminId: 7, customerId: 7 }), false);
  assert.equal(isAdminSessionClaims({ adminId: 7, tokenType: 'customer_access' }), false);
});

test('customer web session accepts the existing customer claim shape only', () => {
  assert.equal(isCustomerSessionClaims({ customerId: 9, provider: 'google', email: 'customer@example.invalid' }), true);
  assert.equal(isCustomerSessionClaims({ adminId: 9, email: 'admin@example.invalid' }), false);
  assert.equal(isCustomerSessionClaims({ customerId: 9, adminId: 9 }), false);
});

test('mobile customer access tokens cannot be reused as web or admin cookies', () => {
  const mobileAccess = { customerId: 9, tokenType: 'customer_access', iss: 'htet-kabar-api' };
  assert.equal(isCustomerSessionClaims(mobileAccess), false);
  assert.equal(isAdminSessionClaims(mobileAccess), false);
});

test('session guards reject malformed, missing, string, and non-positive identity claims', () => {
  for (const claims of [null, undefined, [], 'token', {}, { adminId: '7' }, { adminId: 0 }, { customerId: '9' }, { customerId: -1 }]) {
    assert.equal(isAdminSessionClaims(claims), false);
    assert.equal(isCustomerSessionClaims(claims), false);
  }
});

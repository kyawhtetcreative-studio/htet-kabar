'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createOrderCode, normalizeOrderCode } = require('../lib/order-code');

test('new order codes use 64-bit uppercase hexadecimal suffixes', () => {
  const code = createOrderCode();
  assert.match(code, /^HK-[A-F0-9]{16}$/);
  assert.equal(normalizeOrderCode(code), code);
});

test('legacy 8-character order codes remain valid and are normalized', () => {
  assert.equal(normalizeOrderCode('hk-abcdef12'), 'HK-ABCDEF12');
});

test('malformed order codes are rejected before database lookup', () => {
  for (const value of [null, 42, '', 'HK-ABCDEF1', 'HK-ABCDEF123456', 'HK-GHIJKL12', 'OTHER-ABCDEF12']) {
    assert.equal(normalizeOrderCode(value), null);
  }
});

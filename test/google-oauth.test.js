'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { createPkcePair, safeEqual } = require('../lib/google-oauth');

test('PKCE challenge follows RFC 7636 S256 derivation', () => {
  const pair = createPkcePair();
  const expected = crypto.createHash('sha256').update(pair.verifier).digest('base64url');
  assert.equal(pair.challenge, expected);
  assert.match(pair.verifier, /^[A-Za-z0-9_-]{43}$/);
  assert.match(pair.challenge, /^[A-Za-z0-9_-]{43}$/);
});

test('PKCE verifier is unique for separate authorization attempts', () => {
  assert.notEqual(createPkcePair().verifier, createPkcePair().verifier);
});

test('safeEqual accepts equal strings and rejects unequal strings', () => {
  assert.equal(safeEqual('same-state', 'same-state'), true);
  assert.equal(safeEqual('same-state', 'other-state'), false);
  assert.equal(safeEqual('short', 'longer'), false);
});

test('safeEqual rejects non-string inputs', () => {
  assert.equal(safeEqual(null, 'x'), false);
  assert.equal(safeEqual('x', undefined), false);
});

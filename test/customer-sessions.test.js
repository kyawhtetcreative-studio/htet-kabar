'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  ACCESS_TOKEN_SECONDS,
  REFRESH_TOKEN_SECONDS,
  createRefreshToken,
  hashRefreshToken,
  createSessionId,
} = require('../lib/customer-sessions');

test('refresh tokens are high-entropy opaque values stored as SHA-256 hashes', () => {
  const token = createRefreshToken();
  assert.match(token, /^[A-Za-z0-9_-]{43}$/);
  const hash = hashRefreshToken(token);
  assert.match(hash, /^[a-f0-9]{64}$/);
  assert.notEqual(hash, token);
  assert.equal(hashRefreshToken(token), hash);
});

test('refresh token hashing rejects malformed input', () => {
  for (const value of [null, '', 'short', 'token with spaces', 123]) {
    assert.throws(() => hashRefreshToken(value), TypeError);
  }
});

test('session identifiers are UUIDs and lifetimes are bounded', () => {
  assert.match(createSessionId(), /^[0-9a-f-]{36}$/i);
  assert.equal(ACCESS_TOKEN_SECONDS, 900);
  assert.equal(REFRESH_TOKEN_SECONDS, 2592000);
});

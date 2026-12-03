'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { createPkcePair, isValidPkceVerifier, timingSafeStringEqual } = require('../lib/google-oauth');

test('PKCE creates an RFC 7636 verifier and S256 challenge pair', () => {
  const pair = createPkcePair();
  assert.equal(isValidPkceVerifier(pair.verifier), true);
  assert.equal(pair.verifier.length, 43);
  assert.equal(pair.challenge, createHash('sha256').update(pair.verifier, 'ascii').digest('base64url'));
  assert.match(pair.challenge, /^[A-Za-z0-9_-]{43}$/);
});

test('PKCE verifiers are unpredictable across transactions', () => {
  const first = createPkcePair();
  const second = createPkcePair();
  assert.notEqual(first.verifier, second.verifier);
  assert.notEqual(first.challenge, second.challenge);
});

test('PKCE verifier validation rejects malformed and out-of-range values', () => {
  for (const value of [null, 1, '', 'x'.repeat(42), 'x'.repeat(129), 'x'.repeat(42) + '!', 'with space'.repeat(5)]) {
    assert.equal(isValidPkceVerifier(value), false);
  }
  assert.equal(isValidPkceVerifier('A'.repeat(43)), true);
  assert.equal(isValidPkceVerifier('A'.repeat(128)), true);
});

test('OAuth state comparison is constant-time for equal-length strings and rejects invalid inputs', () => {
  assert.equal(timingSafeStringEqual('state-value', 'state-value'), true);
  assert.equal(timingSafeStringEqual('state-value', 'state-valuE'), false);
  assert.equal(timingSafeStringEqual('short', 'longer'), false);
  assert.equal(timingSafeStringEqual(null, 'state-value'), false);
});

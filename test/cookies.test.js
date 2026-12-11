'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { parseCookieHeader } = require('../lib/cookies');

test('parses ordinary and URL-encoded cookie values', () => {
  const cookies = parseCookieHeader('hk_admin=abc; theme=dark%20mode');
  assert.equal(cookies.hk_admin, 'abc');
  assert.equal(cookies.theme, 'dark mode');
});

test('ignores malformed cookie values without throwing', () => {
  const cookies = parseCookieHeader('broken=%E0%A4%A; valid=value');
  assert.equal(Object.hasOwn(cookies, 'broken'), false);
  assert.equal(cookies.valid, 'value');
});

test('keeps the first occurrence of duplicate cookie names', () => {
  const cookies = parseCookieHeader('session=first; session=second');
  assert.equal(cookies.session, 'first');
});

test('does not expose prototype properties from cookie names', () => {
  const cookies = parseCookieHeader('__proto__=safe; constructor=value');
  assert.equal(Object.getPrototypeOf(cookies), null);
  assert.equal(cookies.__proto__, 'safe');
  assert.equal(cookies.constructor, 'value');
});

test('returns an empty cookie map for missing or non-string headers', () => {
  assert.deepEqual(Object.keys(parseCookieHeader(undefined)), []);
  assert.deepEqual(Object.keys(parseCookieHeader('')), []);
  assert.deepEqual(Object.keys(parseCookieHeader(42)), []);
});

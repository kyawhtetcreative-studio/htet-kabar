'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { parseCookieHeader } = require('../lib/cookies');

test('parses cookie values containing equals signs', () => {
  const cookies = parseCookieHeader('session=abc%3Ddef; theme=dark');
  assert.equal(cookies.session, 'abc=def');
  assert.equal(cookies.theme, 'dark');
});

test('malformed percent escapes do not throw or discard other cookies', () => {
  const cookies = parseCookieHeader('bad=%E0%A4%A; good=value');
  assert.equal(cookies.bad, '%E0%A4%A');
  assert.equal(cookies.good, 'value');
});

test('ignores invalid and duplicate cookie names safely', () => {
  const cookies = parseCookieHeader('=empty; __proto__=safe; a=first; a=second');
  assert.equal(cookies.a, 'first');
  assert.equal(Object.getPrototypeOf(cookies), null);
  assert.equal(cookies.__proto__, 'safe');
});

test('handles absent cookie headers', () => {
  assert.deepEqual(Object.keys(parseCookieHeader(undefined)), []);
});

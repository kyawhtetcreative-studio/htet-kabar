'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const cookieParser = require('../lib/cookie-parser');

function run(header) {
  const req = { headers: { cookie: header || '' } };
  const res = {
    statusCode: 200,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; }
  };
  let nextCalled = false;
  cookieParser()(req, res, () => { nextCalled = true; });
  return { req, res, nextCalled };
}

test('decodes valid cookie values', () => {
  const { req, nextCalled } = run('hk_admin=token%2Epart; theme=dark');
  assert.equal(req.cookies.hk_admin, 'token.part');
  assert.equal(req.cookies.theme, 'dark');
  assert.equal(nextCalled, true);
});

test('keeps the first value for duplicate cookie names', () => {
  const { req } = run('session=first; session=second');
  assert.equal(req.cookies.session, 'first');
});

test('returns 400 for malformed percent encoding', () => {
  const { res, nextCalled } = run('session=%E0%A4%A');
  assert.equal(res.statusCode, 400);
  assert.equal(nextCalled, false);
});

test('uses a null-prototype cookie map for prototype-like keys', () => {
  const { req } = run('__proto__=safe; constructor=value');
  assert.equal(Object.getPrototypeOf(req.cookies), null);
  assert.equal(req.cookies.__proto__, 'safe');
  assert.equal({}.polluted, undefined);
});

test('ignores malformed cookie segments and continues parsing', () => {
  const { req, nextCalled } = run('invalid-segment; =empty; valid=yes');
  assert.equal(req.cookies.valid, 'yes');
  assert.equal(nextCalled, true);
});

'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { MAX_IMAGE_BYTES, validateSiteSettingsInput } = require('../lib/site-settings-validation');

const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jfV8AAAAASUVORK5CYII=';
const validSettings = () => ({
  brand_name: 'HTET KABAR',
  logo_url: 'https://cdn.example.invalid/logo.png?token=private',
  announcement: 'Welcome',
  post_title: 'News',
  post_body: 'Public update',
  post_image_url: 'data:image/png;base64,' + png
});

test('accepts supported Burmese-site settings and preserves their text', () => {
  const input = validSettings();
  const result = validateSiteSettingsInput(input);
  assert.equal(result.ok, true);
  assert.deepEqual(result.value, input);
});

test('rejects null, arrays, primitives, and empty payloads', () => {
  for (const input of [null, undefined, [], 'settings', 42, {}]) assert.equal(validateSiteSettingsInput(input).ok, false);
});

test('rejects unknown keys and non-string values instead of coercing objects', () => {
  assert.equal(validateSiteSettingsInput({ admin_password: 'not-allowed' }).ok, false);
  assert.equal(validateSiteSettingsInput({ brand_name: { value: 'HTET KABAR' } }).ok, false);
  assert.equal(validateSiteSettingsInput({ brand_name: ['HTET KABAR'] }).ok, false);
});

test('enforces field-specific maximum lengths and rejects NUL characters', () => {
  assert.equal(validateSiteSettingsInput({ brand_name: 'x'.repeat(121) }).ok, false);
  assert.equal(validateSiteSettingsInput({ announcement: 'x'.repeat(1001) }).ok, false);
  assert.equal(validateSiteSettingsInput({ post_body: 'x'.repeat(5001) }).ok, false);
  assert.equal(validateSiteSettingsInput({ post_body: 'safe\u0000unsafe' }).ok, false);
});

test('accepts only credential-free HTTPS image URLs', () => {
  assert.equal(validateSiteSettingsInput({ logo_url: 'https://cdn.example.invalid/logo.png' }).ok, true);
  for (const logo_url of ['http://cdn.example.invalid/logo.png', 'javascript:alert(1)', 'https://user:pass@example.invalid/image.png', 'https://']) {
    assert.equal(validateSiteSettingsInput({ logo_url }).ok, false);
  }
});

test('validates canonical image data URLs and file signatures', () => {
  assert.equal(validateSiteSettingsInput({ logo_url: 'data:image/png;base64,' + png }).ok, true);
  assert.equal(validateSiteSettingsInput({ logo_url: 'data:image/jpeg;base64,' + png }).ok, false);
  assert.equal(validateSiteSettingsInput({ logo_url: 'data:image/png;base64,not-base64' }).ok, false);
  assert.equal(validateSiteSettingsInput({ logo_url: 'data:image/svg+xml;base64,PHN2Zz4=' }).ok, false);
});

test('rejects data URLs larger than one MiB', () => {
  const bytes = Buffer.alloc(MAX_IMAGE_BYTES + 1);
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]).copy(bytes);
  const oversized = 'data:image/png;base64,' + bytes.toString('base64');
  assert.equal(validateSiteSettingsInput({ post_image_url: oversized }).ok, false);
});

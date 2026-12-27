'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');

const server = readFileSync(path.join(__dirname, '..', 'server.js'), 'utf8');

test('database-backed health endpoint is protected by a bounded per-IP rate limit', () => {
  assert.match(server, /const healthLimit\s*=\s*rateLimit\(\{[^}]*windowMs\s*:\s*60\s*\*\s*1000[^}]*limit\s*:\s*120/s);
  assert.match(server, /app\.get\(['"]\/api\/health['"],\s*healthLimit\s*,\s*async\s*\(/);
});

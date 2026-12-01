'use strict';

const { randomBytes } = require('node:crypto');

const ORDER_CODE_PATTERN = /^HK-(?:[A-F0-9]{8}|[A-F0-9]{16})$/;

function createOrderCode() {
  return 'HK-' + randomBytes(8).toString('hex').toUpperCase();
}

function normalizeOrderCode(value) {
  if (typeof value !== 'string') return null;
  const normalized = value.trim().toUpperCase();
  return ORDER_CODE_PATTERN.test(normalized) ? normalized : null;
}

module.exports = { createOrderCode, normalizeOrderCode, ORDER_CODE_PATTERN };

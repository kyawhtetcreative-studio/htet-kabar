'use strict';

const { randomBytes, createHash, randomUUID } = require('node:crypto');

const ACCESS_TOKEN_SECONDS = 15 * 60;
const REFRESH_TOKEN_SECONDS = 30 * 24 * 60 * 60;

function createRefreshToken() {
  return randomBytes(32).toString('base64url');
}

function hashRefreshToken(token) {
  if (typeof token !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(token)) {
    throw new TypeError('Refresh token format is invalid');
  }
  return createHash('sha256').update(token, 'utf8').digest('hex');
}

function createSessionId() {
  return randomUUID();
}

module.exports = {
  ACCESS_TOKEN_SECONDS,
  REFRESH_TOKEN_SECONDS,
  createRefreshToken,
  hashRefreshToken,
  createSessionId,
};

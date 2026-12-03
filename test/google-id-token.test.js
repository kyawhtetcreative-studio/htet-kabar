'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { verifyGoogleIdToken } = require('../lib/google-id-token');

function fakeClient(payload, error) {
  return {
    async verifyIdToken(args) {
      assert.equal(args.idToken, 'a'.repeat(32));
      assert.equal(args.audience, 'web-client-id.apps.googleusercontent.com');
      if (error) throw error;
      return { getPayload: () => payload };
    },
  };
}

test('verifies ID token against the configured web OAuth audience', async () => {
  const identity = await verifyGoogleIdToken(
    'a'.repeat(32),
    'web-client-id.apps.googleusercontent.com',
    fakeClient({
      sub: 'google-subject',
      email: 'USER@example.com',
      email_verified: true,
      name: 'Customer',
      picture: 'https://example.com/avatar.png',
    }),
  );
  assert.deepEqual(identity, {
    providerId: 'google-subject',
    email: 'user@example.com',
    name: 'Customer',
    avatarUrl: 'https://example.com/avatar.png',
  });
});

test('rejects missing, malformed, or oversized token and audience', async () => {
  await assert.rejects(() => verifyGoogleIdToken('', 'audience'), /token is invalid/);
  await assert.rejects(() => verifyGoogleIdToken('a'.repeat(32), ''), /audience is not configured/);
  await assert.rejects(() => verifyGoogleIdToken('a'.repeat(8193), 'audience'), /token is invalid/);
});

test('rejects invalid signature, issuer, expiry, or audience reported by Google verifier', async () => {
  await assert.rejects(
    () => verifyGoogleIdToken(
      'a'.repeat(32),
      'web-client-id.apps.googleusercontent.com',
      fakeClient(null, new Error('invalid token')),
    ),
    /verification failed/,
  );
});

test('rejects identity without verified email or stable subject', async () => {
  for (const payload of [
    { sub: 'google-subject', email: 'user@example.com', email_verified: false },
    { email: 'user@example.com', email_verified: true },
    { sub: 'google-subject', email_verified: true },
  ]) {
    await assert.rejects(
      () => verifyGoogleIdToken(
        'a'.repeat(32),
        'web-client-id.apps.googleusercontent.com',
        fakeClient(payload),
      ),
      /identity is not verified/,
    );
  }
});

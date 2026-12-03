'use strict';

const { OAuth2Client } = require('google-auth-library');

const googleClient = new OAuth2Client();

async function verifyGoogleIdToken(idToken, audience, client = googleClient) {
  if (typeof idToken !== 'string' || idToken.length < 20 || idToken.length > 8192) {
    throw new TypeError('Google ID token is invalid');
  }
  if (typeof audience !== 'string' || !audience.trim() || audience.length > 512) {
    throw new TypeError('Google OAuth audience is not configured');
  }

  let payload;
  try {
    const ticket = await client.verifyIdToken({
      idToken,
      audience: audience.trim(),
    });
    payload = ticket && typeof ticket.getPayload === 'function'
      ? ticket.getPayload()
      : null;
  } catch {
    throw new Error('Google ID token verification failed');
  }

  if (
    !payload ||
    typeof payload.sub !== 'string' ||
    !payload.sub.trim() ||
    typeof payload.email !== 'string' ||
    !payload.email.trim() ||
    payload.email_verified !== true
  ) {
    throw new Error('Google account identity is not verified');
  }

  return {
    providerId: payload.sub,
    email: payload.email.trim().toLowerCase(),
    name: typeof payload.name === 'string' ? payload.name.slice(0, 120) : '',
    avatarUrl: typeof payload.picture === 'string' ? payload.picture.slice(0, 2048) : '',
  };
}

module.exports = { verifyGoogleIdToken };

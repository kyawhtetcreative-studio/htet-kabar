'use strict';

function parseCookieHeader(header) {
  const cookies = Object.create(null);
  if (typeof header !== 'string' || !header) return cookies;

  for (const part of header.split(';')) {
    const separator = part.indexOf('=');
    if (separator < 1) continue;

    const name = part.slice(0, separator).trim();
    const rawValue = part.slice(separator + 1).trim();
    if (!name || Object.prototype.hasOwnProperty.call(cookies, name)) continue;

    try {
      cookies[name] = decodeURIComponent(rawValue);
    } catch {
      // Ignore malformed values rather than allowing a bad cookie to break the request.
    }
  }

  return cookies;
}

module.exports = { parseCookieHeader };

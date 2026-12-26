'use strict';

function parseCookieHeader(header = '') {
  const cookies = Object.create(null);
  if (typeof header !== 'string' || !header) return cookies;

  for (const part of header.split(';')) {
    const item = part.trim();
    if (!item) continue;
    const separator = item.indexOf('=');
    if (separator <= 0) continue;

    const name = item.slice(0, separator).trim();
    if (!name || Object.prototype.hasOwnProperty.call(cookies, name)) continue;

    const rawValue = item.slice(separator + 1).trim();
    try {
      cookies[name] = decodeURIComponent(rawValue);
    } catch {
      // Ignore malformed percent escapes without crashing the whole request.
      cookies[name] = rawValue;
    }
  }

  return cookies;
}

module.exports = { parseCookieHeader };

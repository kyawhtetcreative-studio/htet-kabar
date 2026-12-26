'use strict';

module.exports = function cookieParser() {
  return function parseCookies(req, res, next) {
    req.cookies = Object.create(null);
    for (const item of (req.headers.cookie || '').split(';')) {
      const part = item.trim();
      if (!part) continue;
      const separator = part.indexOf('=');
      if (separator <= 0) continue;

      const key = part.slice(0, separator).trim();
      const rawValue = part.slice(separator + 1);
      if (!/^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/.test(key)) continue;
      if (Object.prototype.hasOwnProperty.call(req.cookies, key)) continue;

      try {
        req.cookies[key] = decodeURIComponent(rawValue);
      } catch {
        return res.status(400).json({ error: 'Cookie ပုံစံမမှန်ပါ။' });
      }
    }
    return next();
  };
};

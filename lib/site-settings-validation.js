'use strict';

const MAX_IMAGE_BYTES = 1024 * 1024;
const FIELD_LIMITS = Object.freeze({
  brand_name: 120,
  logo_url: 1400000,
  announcement: 1000,
  post_title: 500,
  post_body: 5000,
  post_image_url: 1400000
});
const IMAGE_KEYS = new Set(['logo_url', 'post_image_url']);

function hasImageSignature(buffer, mimeType) {
  if (mimeType === 'png') return buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  if (mimeType === 'jpeg') return buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  if (mimeType === 'webp') return buffer.length >= 12 && buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP';
  return false;
}

function validateImageSetting(value) {
  if (!value) return { ok: true };
  if (/^https:\/\//i.test(value)) {
    try {
      const url = new URL(value);
      if (url.protocol !== 'https:' || !url.hostname || url.username || url.password) {
        return { ok: false, error: 'ပုံ URL သည် လုံခြုံသော HTTPS URL ဖြစ်ရပါမည်။' };
      }
      return { ok: true };
    } catch {
      return { ok: false, error: 'ပုံ URL မမှန်ပါ။' };
    }
  }
  const match = value.match(/^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/i);
  if (!match) {
    return { ok: false, error: 'ပုံ URL သည် HTTPS သို့မဟုတ် PNG/JPG/WebP Upload ဖြစ်ရပါမည်။' };
  }
  const mimeType = match[1].toLowerCase();
  const base64 = match[2];
  if (base64.length % 4 !== 0) return { ok: false, error: 'ပုံဖိုင်အမျိုးအစား မမှန်ပါ။' };
  const buffer = Buffer.from(base64, 'base64');
  if (buffer.length > MAX_IMAGE_BYTES) return { ok: false, error: 'ပုံအရွယ်အစား 1MB ထက်နည်းရပါမည်။' };
  if (buffer.toString('base64') !== base64 || !hasImageSignature(buffer, mimeType)) {
    return { ok: false, error: 'ပုံဖိုင်အမျိုးအစား မမှန်ပါ။' };
  }
  return { ok: true };
}

function validateSiteSettingsInput(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return { ok: false, error: 'Website Settings ပုံစံ မမှန်ပါ။' };
  }
  const keys = Object.keys(input);
  if (!keys.length) return { ok: false, error: 'ပြင်ဆင်လိုသော Setting အနည်းဆုံးတစ်ခု လိုအပ်ပါသည်။' };
  const values = {};
  for (const key of keys) {
    if (!Object.hasOwn(FIELD_LIMITS, key)) {
      return { ok: false, error: 'ခွင့်မပြုထားသော Setting ပါဝင်နေပါသည်။' };
    }
    const value = input[key];
    if (typeof value !== 'string') return { ok: false, error: 'Setting တန်ဖိုးများသည် စာသားဖြစ်ရပါမည်။' };
    if (value.length > FIELD_LIMITS[key] || value.includes('\u0000')) {
      return { ok: false, error: 'စာသားအရှည် သို့မဟုတ် စာလုံးပုံစံ မမှန်ပါ။' };
    }
    if (IMAGE_KEYS.has(key)) {
      const image = validateImageSetting(value);
      if (!image.ok) return image;
    }
    values[key] = value;
  }
  return { ok: true, value: values };
}

module.exports = { MAX_IMAGE_BYTES, FIELD_LIMITS, validateSiteSettingsInput };

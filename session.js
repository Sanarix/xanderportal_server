const crypto = require('crypto');

const COOKIE_NAME = 'session';
const TWELVE_HOURS_MS = 12 * 60 * 60 * 1000;

const secret = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

if (!process.env.SESSION_SECRET) {
  console.warn('SESSION_SECRET не задан: сессии сбросятся при перезапуске сервера.');
}

function toBase64Url(value) {
  const buffer = Buffer.isBuffer(value) ? value : Buffer.from(value);
  return buffer.toString('base64').replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
}

function fromBase64Url(value) {
  const padded = value.replace(/-/g, '+').replace(/_/g, '/');
  const pad = padded.length % 4 === 0 ? '' : '='.repeat(4 - (padded.length % 4));
  return Buffer.from(padded + pad, 'base64');
}

function signSession(userId) {
  const body = toBase64Url(JSON.stringify({ userId, exp: Date.now() + TWELVE_HOURS_MS }));
  const signature = crypto.createHmac('sha256', secret).update(body).digest();
  return `${body}.${toBase64Url(signature)}`;
}

function readSession(token) {
  if (!token || !token.includes('.')) {
    return null;
  }
  const dot = token.indexOf('.');
  const body = token.slice(0, dot);
  const signature = token.slice(dot + 1);
  if (!body || !signature) {
    return null;
  }
  const expected = crypto.createHmac('sha256', secret).update(body).digest();
  const actual = fromBase64Url(signature);
  if (actual.length !== expected.length || !crypto.timingSafeEqual(actual, expected)) {
    return null;
  }
  try {
    const payload = JSON.parse(fromBase64Url(body).toString('utf8'));
    if (!payload.userId || payload.exp < Date.now()) {
      return null;
    }
    return { userId: Number(payload.userId) };
  } catch (err) {
    return null;
  }
}

function cookieOptions() {
  const sameSite = process.env.COOKIE_SAMESITE || 'none';
  return {
    httpOnly: true,
    secure: process.env.COOKIE_SECURE !== 'false',
    sameSite,
    path: '/',
    maxAge: TWELVE_HOURS_MS,
  };
}

function sessionTokenFromRequest(req) {
  const header = req.headers.cookie;
  if (!header) {
    return null;
  }
  const pair = header
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${COOKIE_NAME}=`));
  if (!pair) {
    return null;
  }
  return decodeURIComponent(pair.slice(COOKIE_NAME.length + 1));
}

function setSessionCookie(res, userId) {
  res.cookie(COOKIE_NAME, signSession(userId), cookieOptions());
}

function clearSessionCookie(res) {
  res.clearCookie(COOKIE_NAME, cookieOptions());
}

module.exports = {
  COOKIE_NAME,
  signSession,
  readSession,
  sessionTokenFromRequest,
  setSessionCookie,
  clearSessionCookie,
};

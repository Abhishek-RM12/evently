const crypto = require('node:crypto');
const { env } = require('../config/env');
const { parseDurationToMs } = require('./jwt');

const ACCESS_COOKIE_NAME = 'access_token';
const CSRF_COOKIE_NAME = 'csrf_token';

function generateCsrfToken() {
  return crypto.randomBytes(32).toString('hex');
}

function getBaseCookieOptions() {
  return {
    sameSite: 'lax',
    secure: env.NODE_ENV === 'production',
    path: '/',
  };
}

function setCsrfCookie(res, csrfToken) {
  const maxAge = parseDurationToMs(env.JWT_EXPIRES_IN);
  const baseOptions = getBaseCookieOptions();

  res.cookie(CSRF_COOKIE_NAME, csrfToken, {
    ...baseOptions,
    httpOnly: false,
    maxAge,
  });
}

function setAuthCookies(res, token, csrfToken) {
  const maxAge = parseDurationToMs(env.JWT_EXPIRES_IN);
  const baseOptions = getBaseCookieOptions();

  res.cookie(ACCESS_COOKIE_NAME, token, {
    ...baseOptions,
    httpOnly: true,
    maxAge,
  });

  setCsrfCookie(res, csrfToken);
}

function clearAuthCookies(res) {
  const baseOptions = getBaseCookieOptions();
  res.clearCookie(ACCESS_COOKIE_NAME, { ...baseOptions, httpOnly: true });
  res.clearCookie(CSRF_COOKIE_NAME, { ...baseOptions, httpOnly: false });
}

module.exports = {
  ACCESS_COOKIE_NAME,
  CSRF_COOKIE_NAME,
  generateCsrfToken,
  setCsrfCookie,
  setAuthCookies,
  clearAuthCookies,
};

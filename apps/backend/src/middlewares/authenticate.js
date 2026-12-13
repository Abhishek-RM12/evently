const crypto = require('node:crypto');
const cookie = require('cookie');
const { AppError } = require('../utils/AppError');
const { asyncHandler } = require('../utils/asyncHandler');
const { verifyAuthToken } = require('../utils/jwt');
const { ACCESS_COOKIE_NAME, CSRF_COOKIE_NAME } = require('../utils/authCookies');
const authRepository = require('../modules/auth/auth.repository');

const STATE_CHANGING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

function extractTokenFromRequest(req) {
  const authHeader = req.headers.authorization;

  if (authHeader !== undefined) {
    const parts = String(authHeader).trim().split(/\s+/);
    if (parts.length !== 2 || parts[0].toLowerCase() !== 'bearer' || !parts[1]) {
      throw new AppError(
        'Invalid Authorization header format. Expected Bearer token.',
        401,
        'INVALID_TOKEN'
      );
    }

    return { token: parts[1], source: 'bearer' };
  }

  const parsedCookies = req.headers.cookie ? cookie.parse(req.headers.cookie) : {};
  const cookieToken = parsedCookies[ACCESS_COOKIE_NAME];

  if (cookieToken) {
    return { token: cookieToken, source: 'cookie', cookies: parsedCookies };
  }

  throw new AppError('Authentication required.', 401, 'AUTHENTICATION_REQUIRED');
}

function verifyCsrfForCookieSession(req, cookies) {
  if (!STATE_CHANGING_METHODS.has(req.method.toUpperCase())) {
    return;
  }

  const cookieCsrf = cookies?.[CSRF_COOKIE_NAME];
  const headerCsrf = req.headers['x-csrf-token'];

  if (
    typeof cookieCsrf !== 'string' ||
    typeof headerCsrf !== 'string' ||
    !cookieCsrf ||
    !headerCsrf
  ) {
    throw new AppError('Missing or invalid CSRF token.', 403, 'CSRF_TOKEN_INVALID');
  }

  const cookieBuf = Buffer.from(cookieCsrf, 'utf8');
  const headerBuf = Buffer.from(headerCsrf, 'utf8');

  if (
    cookieBuf.length !== headerBuf.length ||
    !crypto.timingSafeEqual(cookieBuf, headerBuf)
  ) {
    throw new AppError('Missing or invalid CSRF token.', 403, 'CSRF_TOKEN_INVALID');
  }
}

async function resolveAuthenticatedUser(req) {
  const { token, source, cookies } = extractTokenFromRequest(req);

  if (source === 'cookie') {
    verifyCsrfForCookieSession(req, cookies);
  }

  let payload;
  try {
    payload = verifyAuthToken(token);
  } catch (error) {
    if (error && error.name === 'TokenExpiredError') {
      throw new AppError('Authentication token has expired.', 401, 'TOKEN_EXPIRED');
    }
    throw new AppError('Invalid authentication token.', 401, 'INVALID_TOKEN');
  }

  if (!payload || typeof payload.sub !== 'string') {
    throw new AppError('Invalid authentication token.', 401, 'INVALID_TOKEN');
  }

  const user = await authRepository.findSafeUserById(payload.sub);
  if (!user) {
    throw new AppError(
      'Authenticated account no longer exists.',
      401,
      'ACCOUNT_NOT_FOUND'
    );
  }

  return { user, source };
}

const authenticate = asyncHandler(async (req, _res, next) => {
  const { user, source } = await resolveAuthenticatedUser(req);
  req.user = user;
  req.authSource = source;
  next();
});

const optionalAuthenticate = asyncHandler(async (req, _res, next) => {
  try {
    const { user, source } = await resolveAuthenticatedUser(req);
    req.user = user;
    req.authSource = source;
  } catch {
    req.user = null;
    req.authSource = null;
  }
  next();
});

module.exports = {
  authenticate,
  optionalAuthenticate,
  verifyCsrfForCookieSession,
};

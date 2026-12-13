const cookie = require('cookie');
const { AppError } = require('../../utils/AppError');
const { asyncHandler } = require('../../utils/asyncHandler');
const { sendSuccess } = require('../../utils/apiResponse');
const {
  ACCESS_COOKIE_NAME,
  CSRF_COOKIE_NAME,
  generateCsrfToken,
  setCsrfCookie,
  setAuthCookies,
  clearAuthCookies,
} = require('../../utils/authCookies');
const { verifyCsrfForCookieSession } = require('../../middlewares/authenticate');
const authService = require('./auth.service');

const register = asyncHandler(async (req, res) => {
  const result = await authService.registerUser(req.body);

  return sendSuccess(res, {
    statusCode: 201,
    message: 'User registered successfully.',
    data: result,
  });
});

const BEARER_HEADER_PATTERN = /^Bearer\s+\S+$/i;

function isBrowserCookieTransport(req) {
  const transport = String(req.headers['x-auth-transport'] || '').toLowerCase();
  if (transport === 'cookie') {
    return true;
  }
  if (transport === 'bearer') {
    return false;
  }
  return Boolean(req.headers.origin);
}

const login = asyncHandler(async (req, res) => {
  const { user, token, csrfToken } = await authService.loginUser(req.body);

  setAuthCookies(res, token, csrfToken);

  const responseData = isBrowserCookieTransport(req)
    ? { user, csrfToken }
    : { user, token, csrfToken };

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Login successful.',
    data: responseData,
  });
});

const getMe = asyncHandler(async (req, res) => {
  const cookies = req.headers.cookie ? cookie.parse(req.headers.cookie) : {};
  let csrfToken = cookies[CSRF_COOKIE_NAME] || null;

  if (req.authSource === 'cookie' && !csrfToken) {
    csrfToken = generateCsrfToken();
    setCsrfCookie(res, csrfToken);
  }

  return sendSuccess(res, {
    statusCode: 200,
    data: {
      user: req.user,
      ...(csrfToken ? { csrfToken } : {}),
    },
  });
});

const logout = asyncHandler(async (req, res) => {
  const authHeader = req.headers.authorization;
  const isBearerAuth =
    typeof authHeader === 'string' && BEARER_HEADER_PATTERN.test(authHeader.trim());

  if (authHeader !== undefined && !isBearerAuth) {
    throw new AppError(
      'Invalid Authorization header format. Expected Bearer token.',
      401,
      'INVALID_TOKEN'
    );
  }

  const cookies = req.headers.cookie ? cookie.parse(req.headers.cookie) : {};
  if (cookies[ACCESS_COOKIE_NAME] && !isBearerAuth) {
    verifyCsrfForCookieSession(req, cookies);
  }

  clearAuthCookies(res);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Logged out successfully.',
    data: null,
  });
});

module.exports = {
  register,
  login,
  getMe,
  logout,
};

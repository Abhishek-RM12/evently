const rateLimit = require('express-rate-limit');
const { env } = require('../config/env');

function createAuthRateLimiter({
  max = 10,
  windowMs = 15 * 60 * 1000,
  message = 'Too many authentication attempts. Please try again later.',
} = {}) {
  return rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    skip: () =>
      env.NODE_ENV === 'test' && process.env.ENABLE_AUTH_RATE_LIMIT_IN_TEST !== 'true',
    message: {
      success: false,
      error: {
        code: 'RATE_LIMIT_EXCEEDED',
        message,
      },
    },
  });
}

const loginRateLimiter = createAuthRateLimiter({
  max: 10,
  windowMs: 15 * 60 * 1000,
  message: 'Too many login attempts. Please try again later.',
});

const registerRateLimiter = createAuthRateLimiter({
  max: 10,
  windowMs: 15 * 60 * 1000,
  message: 'Too many registration attempts. Please try again later.',
});

module.exports = {
  createAuthRateLimiter,
  loginRateLimiter,
  registerRateLimiter,
};

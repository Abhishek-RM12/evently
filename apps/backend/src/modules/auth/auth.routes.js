const express = require('express');
const { validateRequest } = require('../../middlewares/validate');
const { authenticate } = require('../../middlewares/authenticate');
const {
  loginRateLimiter,
  registerRateLimiter,
} = require('../../middlewares/rateLimiters');
const { registerSchema, loginSchema } = require('./auth.schema');
const authController = require('./auth.controller');

const router = express.Router();

router.post(
  '/register',
  registerRateLimiter,
  validateRequest({ body: registerSchema }),
  authController.register
);

router.post(
  '/login',
  loginRateLimiter,
  validateRequest({ body: loginSchema }),
  authController.login
);

router.get('/me', authenticate, authController.getMe);
router.post('/logout', authController.logout);

module.exports = router;

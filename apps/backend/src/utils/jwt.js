const jwt = require('jsonwebtoken');
const { env } = require('../config/env');

const DURATION_PATTERN = /^(\d+)([smhdw])?$/i;

const UNIT_MULTIPLIERS_MS = {
  s: 1000,
  m: 60 * 1000,
  h: 60 * 60 * 1000,
  d: 24 * 60 * 60 * 1000,
  w: 7 * 24 * 60 * 60 * 1000,
};

function parseDurationToMs(duration) {
  if (typeof duration === 'number') {
    if (!Number.isFinite(duration) || duration <= 0) {
      throw new Error('Duration number must be a positive finite number of seconds.');
    }
    return duration * 1000;
  }

  if (typeof duration !== 'string' || !duration.trim()) {
    throw new Error('Duration must be a non-empty string or positive number.');
  }

  const match = duration.trim().match(DURATION_PATTERN);
  if (!match) {
    throw new Error(
      `Unsupported duration format "${duration}". Expected positive integer with optional unit (s, m, h, d, w).`
    );
  }

  const amount = Number(match[1]);
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error(`Duration value must be greater than zero: "${duration}".`);
  }

  const unit = (match[2] || 's').toLowerCase();
  return amount * UNIT_MULTIPLIERS_MS[unit];
}

function signAuthToken({ userId, role }) {
  const expiresInSeconds = Math.floor(parseDurationToMs(env.JWT_EXPIRES_IN) / 1000);

  return jwt.sign(
    {
      sub: userId,
      role,
    },
    env.JWT_SECRET,
    {
      algorithm: 'HS256',
      expiresIn: expiresInSeconds,
      issuer: env.JWT_ISSUER,
      audience: env.JWT_AUDIENCE,
    }
  );
}

function verifyAuthToken(token) {
  return jwt.verify(token, env.JWT_SECRET, {
    algorithms: ['HS256'],
    issuer: env.JWT_ISSUER,
    audience: env.JWT_AUDIENCE,
  });
}

module.exports = {
  signAuthToken,
  verifyAuthToken,
  parseDurationToMs,
};

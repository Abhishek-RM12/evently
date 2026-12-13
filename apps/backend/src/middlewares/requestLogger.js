const crypto = require('node:crypto');
const morgan = require('morgan');
const { env } = require('../config/env');

function attachRequestId(req, res, next) {
  const requestId = req.headers['x-request-id'] || crypto.randomUUID();
  req.id = requestId;
  res.setHeader('X-Request-Id', requestId);
  next();
}

morgan.token('request-id', (req) => req.id || '-');

const httpLogger = morgan(
  env.NODE_ENV === 'production'
    ? ':request-id :method :url :status :res[content-length] - :response-time ms'
    : 'dev',
  {
    skip: () => env.NODE_ENV === 'test',
  }
);

module.exports = { attachRequestId, httpLogger };

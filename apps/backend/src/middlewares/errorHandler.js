const { ZodError } = require('zod');
const { env } = require('../config/env');
const { logger } = require('../config/logger');
const { AppError } = require('../utils/AppError');
const { sendError } = require('../utils/apiResponse');

function mapPrismaError(error) {
  switch (error.code) {
    case 'P2002':
      return {
        statusCode: 409,
        code: 'UNIQUE_CONSTRAINT_VIOLATION',
        message: 'A record with the provided unique identifier already exists.',
      };
    case 'P2003':
      return {
        statusCode: 409,
        code: 'FOREIGN_KEY_CONSTRAINT',
        message: 'Operation violates an existing record relationship.',
      };
    case 'P2025':
      return {
        statusCode: 404,
        code: 'RECORD_NOT_FOUND',
        message: 'The requested resource was not found.',
      };
    default:
      return null;
  }
}

function errorHandler(err, req, res, _next) {
  if (err instanceof ZodError) {
    const details = err.issues.map((issue) => ({
      path: issue.path.join('.'),
      message: issue.message,
    }));

    return sendError(res, {
      statusCode: 400,
      code: 'VALIDATION_ERROR',
      message: 'Request validation failed.',
      details,
    });
  }

  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return sendError(res, {
      statusCode: 400,
      code: 'INVALID_JSON',
      message: 'Malformed JSON request payload.',
    });
  }

  if (err && typeof err.code === 'string' && err.code.startsWith('P2')) {
    const mapped = mapPrismaError(err);
    if (mapped) {
      return sendError(res, mapped);
    }
  }

  if (err instanceof AppError) {
    return sendError(res, {
      statusCode: err.statusCode,
      code: err.code,
      message: err.message,
      details: err.details,
    });
  }

  if (err && err.statusCode === 403 && err.message?.includes('CORS')) {
    return sendError(res, {
      statusCode: 403,
      code: 'CORS_FORBIDDEN',
      message: 'Origin is not permitted by CORS policy.',
    });
  }

  logger.error('Unhandled error', {
    requestId: req.id,
    method: req.method,
    path: req.originalUrl,
    message: err?.message,
    ...(env.NODE_ENV !== 'production' ? { stack: err?.stack } : {}),
  });

  return sendError(res, {
    statusCode: 500,
    code: 'INTERNAL_SERVER_ERROR',
    message: 'An unexpected error occurred.',
  });
}

module.exports = { errorHandler };

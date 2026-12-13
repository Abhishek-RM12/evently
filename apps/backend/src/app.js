const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const { env } = require('./config/env');
const { corsOptions } = require('./config/cors');
const { attachRequestId, httpLogger } = require('./middlewares/requestLogger');
const { notFoundHandler } = require('./middlewares/notFound');
const { errorHandler } = require('./middlewares/errorHandler');
const healthRoutes = require('./modules/health/health.routes');
const { apiRouter } = require('./routes');

const app = express();

app.disable('x-powered-by');
app.use(attachRequestId);
app.use(helmet());
app.use(cors(corsOptions));

if (env.NODE_ENV !== 'test') {
  app.use(
    rateLimit({
      windowMs: 15 * 60 * 1000,
      max: 300,
      standardHeaders: true,
      legacyHeaders: false,
      message: {
        success: false,
        error: {
          code: 'RATE_LIMIT_EXCEEDED',
          message: 'Too many requests. Please try again later.',
        },
      },
    })
  );
}

app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ extended: false, limit: '100kb' }));
app.use(httpLogger);

app.use('/health', healthRoutes);
app.use('/api', apiRouter);

app.use(notFoundHandler);
app.use(errorHandler);

module.exports = { app };

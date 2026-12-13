const { env } = require('./config/env');
const { logger } = require('./config/logger');
const { connectDatabaseWithRetry, disconnectDatabase } = require('./config/prisma');
const { app } = require('./app');

let server;

async function startServer() {
  try {
    await connectDatabaseWithRetry();

    server = app.listen(env.PORT, () => {
      logger.info('Backend server started', {
        port: env.PORT,
        environment: env.NODE_ENV,
      });
    });
  } catch (error) {
    logger.error('Failed to start backend server', { reason: error.message });
    process.exit(1);
  }
}

async function shutdown(signal) {
  logger.info('Shutdown signal received', { signal });

  if (server) {
    await new Promise((resolve) => {
      server.close(resolve);
    });
  }

  await disconnectDatabase();
  logger.info('Graceful shutdown completed');
  process.exit(0);
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

startServer();

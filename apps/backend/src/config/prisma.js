const { PrismaClient } = require('@prisma/client');
const { env } = require('./env');
const { logger } = require('./logger');

const globalForPrisma = globalThis;

const prisma =
  globalForPrisma.__prismaClient ||
  new PrismaClient({
    log: env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
  });

if (env.NODE_ENV !== 'production') {
  globalForPrisma.__prismaClient = prisma;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Verifies MySQL connectivity with bounded retries before the HTTP server accepts requests.
 */
async function connectDatabaseWithRetry(
  maxRetries = env.DB_CONNECT_MAX_RETRIES,
  delayMs = env.DB_CONNECT_RETRY_DELAY_MS
) {
  for (let attempt = 1; attempt <= maxRetries; attempt += 1) {
    try {
      await prisma.$connect();
      await prisma.$queryRaw`SELECT 1`;
      logger.info('Database connection established', { attempt });
      return;
    } catch (error) {
      logger.warn('Database connection attempt failed', {
        attempt,
        maxRetries,
        reason: error.message,
      });
      if (attempt === maxRetries) {
        throw new Error(
          `Unable to connect to MySQL after ${maxRetries} attempts: ${error.message}`
        );
      }
      await sleep(delayMs);
    }
  }
}

async function checkDatabaseHealth() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return { status: 'connected' };
  } catch (error) {
    return { status: 'disconnected', error: error.message };
  }
}

async function disconnectDatabase() {
  await prisma.$disconnect();
}

module.exports = {
  prisma,
  connectDatabaseWithRetry,
  checkDatabaseHealth,
  disconnectDatabase,
};

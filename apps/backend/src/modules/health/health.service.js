const { checkDatabaseHealth } = require('../../config/prisma');

async function getHealthStatus() {
  const dbHealth = await checkDatabaseHealth();
  const isHealthy = dbHealth.status === 'connected';

  return {
    isHealthy,
    payload: {
      status: isHealthy ? 'ok' : 'degraded',
      service: 'incubyte-event-booking-api',
      database: dbHealth.status,
      timestamp: new Date().toISOString(),
    },
  };
}

module.exports = { getHealthStatus };

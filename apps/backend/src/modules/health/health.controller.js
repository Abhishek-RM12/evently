const { asyncHandler } = require('../../utils/asyncHandler');
const { sendSuccess } = require('../../utils/apiResponse');
const healthService = require('./health.service');

const getHealth = asyncHandler(async (_req, res) => {
  const { isHealthy, payload } = await healthService.getHealthStatus();
  const statusCode = isHealthy ? 200 : 503;

  return sendSuccess(res, {
    statusCode,
    data: payload,
  });
});

module.exports = { getHealth };

const { env } = require('./env');

function formatEntry(level, message, meta) {
  const timestamp = new Date().toISOString();
  if (env.NODE_ENV === 'production') {
    return JSON.stringify({ timestamp, level, message, ...(meta || {}) });
  }
  const suffix = meta && Object.keys(meta).length > 0 ? ` ${JSON.stringify(meta)}` : '';
  return `[${timestamp}] ${level.toUpperCase()}: ${message}${suffix}`;
}

const logger = {
  info(message, meta) {
    if (env.NODE_ENV !== 'test') {
      console.info(formatEntry('info', message, meta));
    }
  },
  warn(message, meta) {
    if (env.NODE_ENV !== 'test') {
      console.warn(formatEntry('warn', message, meta));
    }
  },
  error(message, meta) {
    if (env.NODE_ENV !== 'test') {
      console.error(formatEntry('error', message, meta));
    }
  },
};

module.exports = { logger };

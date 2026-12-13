const fs = require('node:fs');
const path = require('node:path');
const dotenv = require('dotenv');
const { z } = require('zod');

const { assertSafeTestDatabaseUrl } = require('./testDatabaseGuard');

const nodeEnv = process.env.NODE_ENV || 'development';
const envFileName = nodeEnv === 'test' ? '.env.test' : '.env';
const envFilePath = path.resolve(process.cwd(), envFileName);

if (fs.existsSync(envFilePath)) {
  dotenv.config({ path: envFilePath, override: nodeEnv === 'test' });
}

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().max(65535).default(5000),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  DB_CONNECT_MAX_RETRIES: z.coerce.number().int().min(1).max(60).default(10),
  DB_CONNECT_RETRY_DELAY_MS: z.coerce.number().int().min(100).max(30000).default(2000),
  JWT_SECRET: z
    .string()
    .min(32, 'JWT_SECRET must be at least 32 characters long'),
  JWT_EXPIRES_IN: z
    .string()
    .trim()
    .regex(
      /^[1-9]\d*(?:[smhdw])?$/i,
      'JWT_EXPIRES_IN must be a positive duration (e.g. 3600, 15m, 1h, 1d, 1w)'
    )
    .default('1d'),
  JWT_ISSUER: z.string().trim().min(1).default('incubyte-event-booking-api'),
  JWT_AUDIENCE: z.string().trim().min(1).default('incubyte-event-booking-web'),
  BCRYPT_SALT_ROUNDS: z.coerce.number().int().min(4).max(15).default(12),
  CORS_ORIGIN: z.string().min(1).default('http://localhost:5173'),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const formattedErrors = parsed.error.issues
    .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
    .join('; ');
  throw new Error(`Invalid environment configuration: ${formattedErrors}`);
}

if (parsed.data.NODE_ENV === 'test') {
  assertSafeTestDatabaseUrl(parsed.data.DATABASE_URL);
}

const env = Object.freeze({
  ...parsed.data,
  CORS_ORIGINS: parsed.data.CORS_ORIGIN.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
});

module.exports = { env };

const fs = require('node:fs');
const path = require('node:path');
const dotenv = require('dotenv');

const { assertSafeTestDatabaseUrl } = require('../src/config/testDatabaseGuard');

const testEnvPath = path.resolve(__dirname, '../.env.test');
if (fs.existsSync(testEnvPath)) {
  dotenv.config({ path: testEnvPath, override: true });
}

process.env.NODE_ENV = 'test';
process.env.DATABASE_URL =
  process.env.DATABASE_URL ||
  'mysql://event_app:test_only_placeholder@localhost:3307/event_booking_test';
process.env.JWT_SECRET =
  process.env.JWT_SECRET || 'test_only_jwt_secret_minimum_32_characters_long';
process.env.JWT_ISSUER = process.env.JWT_ISSUER || 'incubyte-event-booking-api';
process.env.JWT_AUDIENCE = process.env.JWT_AUDIENCE || 'incubyte-event-booking-web';
process.env.CORS_ORIGIN = process.env.CORS_ORIGIN || 'http://localhost:5173';

assertSafeTestDatabaseUrl(process.env.DATABASE_URL);

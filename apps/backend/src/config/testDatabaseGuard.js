const EXPECTED_TEST_DATABASE = 'event_booking_test';

function extractDatabaseName(databaseUrl) {
  if (!databaseUrl || typeof databaseUrl !== 'string') {
    throw new Error('Test DATABASE_URL is missing or empty.');
  }

  let parsedUrl;
  try {
    parsedUrl = new URL(databaseUrl);
  } catch {
    throw new Error('Test DATABASE_URL is not a valid connection URL.');
  }

  const databaseName = parsedUrl.pathname.replace(/^\/+/, '').trim();
  if (!databaseName) {
    throw new Error('Test DATABASE_URL must specify a target database name.');
  }

  return databaseName;
}

/**
 * Prevents test runners from ever executing against development or non-test databases.
 * Never embeds credentials in thrown error messages.
 * @param {string} databaseUrl
 */
function assertSafeTestDatabaseUrl(databaseUrl) {
  const databaseName = extractDatabaseName(databaseUrl);

  if (databaseName !== EXPECTED_TEST_DATABASE) {
    throw new Error(
      `Refusing to run tests against "${databaseName}". Test DATABASE_URL must target "${EXPECTED_TEST_DATABASE}".`
    );
  }

  return databaseName;
}

module.exports = {
  EXPECTED_TEST_DATABASE,
  extractDatabaseName,
  assertSafeTestDatabaseUrl,
};

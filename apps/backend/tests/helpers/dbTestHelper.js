const { prisma } = require('../../src/config/prisma');
const { assertSafeTestDatabaseUrl } = require('../../src/config/testDatabaseGuard');

async function resetTestDatabase() {
  assertSafeTestDatabaseUrl(process.env.DATABASE_URL);

  await prisma.booking.deleteMany();
  await prisma.event.deleteMany();
  await prisma.user.deleteMany();
}

module.exports = { resetTestDatabase };

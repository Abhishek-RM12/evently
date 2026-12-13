const bcrypt = require('bcryptjs');
const { z } = require('zod');
const { env } = require('../config/env');
const { logger } = require('../config/logger');
const {
  prisma,
  connectDatabaseWithRetry,
  disconnectDatabase,
} = require('../config/prisma');
const {
  normalizedEmailSchema,
  passwordPolicySchema,
} = require('../modules/auth/auth.schema');

const seedAdminSchema = z.object({
  name: z
    .string({ required_error: 'ADMIN_NAME is required.' })
    .trim()
    .min(2, 'ADMIN_NAME must be at least 2 characters.')
    .max(120),
  email: normalizedEmailSchema,
  password: passwordPolicySchema,
});

async function runSeedAdmin({ runtimeEnv = process.env, skipConnect = false } = {}) {
  if (
    runtimeEnv.NODE_ENV === 'production' &&
    runtimeEnv.ALLOW_ADMIN_SEED !== 'true'
  ) {
    throw new Error(
      'Refusing to run admin seed in production without ALLOW_ADMIN_SEED=true.'
    );
  }

  const parsed = seedAdminSchema.safeParse({
    name: runtimeEnv.ADMIN_NAME,
    email: runtimeEnv.ADMIN_EMAIL,
    password: runtimeEnv.ADMIN_PASSWORD,
  });

  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ');
    throw new Error(
      `Invalid admin seed environment variables (ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD): ${details}`
    );
  }

  const { name, email, password } = parsed.data;

  if (!skipConnect) {
    await connectDatabaseWithRetry();
  }

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    if (existing.role === 'ADMIN') {
      logger.info('Admin account already exists; skipping seed', { email });
      return;
    }
    throw new Error(
      `Cannot seed admin: account ${email} already exists with role ${existing.role}.`
    );
  }

  const passwordHash = await bcrypt.hash(password, env.BCRYPT_SALT_ROUNDS);

  const admin = await prisma.user.create({
    data: {
      name,
      email,
      passwordHash,
      role: 'ADMIN',
    },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
    },
  });

  logger.info('Initial ADMIN user created', { id: admin.id, email: admin.email });
}

if (require.main === module) {
  runSeedAdmin()
    .then(async () => {
      await disconnectDatabase();
      process.exit(0);
    })
    .catch(async (error) => {
      logger.error('Admin seed failed', { reason: error.message });
      await disconnectDatabase();
      process.exit(1);
    });
}

module.exports = { runSeedAdmin, seedAdminSchema };

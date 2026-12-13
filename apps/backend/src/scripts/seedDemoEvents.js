const { env } = require('../config/env');
const { logger } = require('../config/logger');
const {
  prisma,
  connectDatabaseWithRetry,
  disconnectDatabase,
} = require('../config/prisma');
const { createEventSchema } = require('../modules/events/events.schema');
const { runSeedAdmin } = require('./seedAdmin');

const DAY_MS = 24 * 60 * 60 * 1000;

function futureUtcIso(daysAhead, utcHour, utcMinute = 0) {
  const target = new Date(Date.now() + daysAhead * DAY_MS);
  target.setUTCHours(utcHour, utcMinute, 0, 0);
  return target.toISOString();
}

function buildDemoEventTemplates() {
  return [
    {
      eventCode: 'DEMO-CONF-001',
      name: 'Systems Architecture Summit',
      description:
        'A full-day engineering conference exploring transactional database reliability, InnoDB locking, and resilient service boundaries.',
      venue: 'Bengaluru Convention Center',
      category: 'Conference',
      eventDate: futureUtcIso(14, 9, 30),
      ticketPrice: 79,
      totalSeats: 200,
      availableSeats: 142,
    },
    {
      eventCode: 'DEMO-TECH-002',
      name: 'Distributed Cloud Workshop',
      description:
        'Hands-on infrastructure session covering container health checks, horizontal scaling patterns, and production observability.',
      venue: 'Hyderabad Innovation Hub',
      category: 'Technology',
      eventDate: futureUtcIso(21, 10, 0),
      ticketPrice: 45,
      totalSeats: 80,
      availableSeats: 18,
    },
    {
      eventCode: 'DEMO-DESG-003',
      name: 'Product Design Systems Forum',
      description:
        'Practical case studies on accessible typography scales, token governance, and cross-device interface architecture.',
      venue: 'Pune Design Loft',
      category: 'Design',
      eventDate: futureUtcIso(28, 14, 0),
      ticketPrice: 0,
      totalSeats: 120,
      availableSeats: 95,
    },
    {
      eventCode: 'DEMO-MUS-004',
      name: 'Indie Acoustic Courtyard Night',
      description:
        'An open-air evening showcase featuring independent acoustic ensembles, live sound design, and local artists.',
      venue: 'Mumbai Amphitheater',
      category: 'Music',
      eventDate: futureUtcIso(35, 18, 30),
      ticketPrice: 35,
      totalSeats: 150,
      availableSeats: 64,
    },
    {
      eventCode: 'DEMO-WRK-005',
      name: 'API Reliability & Testing Bootcamp',
      description:
        'Interactive workshop on schema-driven validation, integration testing workflows, and concurrency verification.',
      venue: 'Chennai Tech Studio',
      category: 'Workshop',
      eventDate: futureUtcIso(42, 11, 0),
      ticketPrice: 25,
      totalSeats: 45,
      availableSeats: 45,
    },
    {
      eventCode: 'DEMO-TECH-006',
      name: 'Applied AI Engineering Symposium',
      description:
        'Deep dives into evaluation harnesses, latency budgets, structured outputs, and dependable developer tooling.',
      venue: 'Bengaluru Civic Auditorium',
      category: 'Technology',
      eventDate: futureUtcIso(52, 9, 0),
      ticketPrice: 129,
      totalSeats: 250,
      availableSeats: 185,
    },
    {
      eventCode: 'DEMO-CONF-007',
      name: 'Platform Reliability & SRE Day',
      description:
        'Focused summit on incident response, capacity planning, zero-downtime migrations, and service-level objectives.',
      venue: 'Delhi Habitat Center',
      category: 'Conference',
      eventDate: futureUtcIso(63, 10, 30),
      ticketPrice: 95,
      totalSeats: 60,
      availableSeats: 0,
    },
  ];
}

function assertDevelopmentOnly(runtimeEnv) {
  const nodeEnv = runtimeEnv.NODE_ENV || env.NODE_ENV || 'development';
  if (nodeEnv !== 'development') {
    throw new Error(
      `Demo event seeding only runs in development mode (received NODE_ENV="${nodeEnv}"). Refusing execution.`
    );
  }
}

async function resolveDemoEventOwner(runtimeEnv) {
  const existingAdmin = await prisma.user.findFirst({
    where: { role: 'ADMIN' },
    orderBy: { createdAt: 'asc' },
    select: { id: true, email: true, role: true },
  });

  if (existingAdmin) {
    return existingAdmin;
  }

  const hasAdminEnv =
    Boolean(runtimeEnv.ADMIN_NAME) &&
    Boolean(runtimeEnv.ADMIN_EMAIL) &&
    Boolean(runtimeEnv.ADMIN_PASSWORD);

  if (!hasAdminEnv) {
    throw new Error(
      'Cannot seed demo events: no ADMIN account exists in the database. First configure ADMIN_NAME, ADMIN_EMAIL, and ADMIN_PASSWORD environment variables and run "npm --workspace=apps/backend run seed:admin" (or supply those environment variables when running seed:demo).'
    );
  }

  await runSeedAdmin({ runtimeEnv, skipConnect: true });

  const normalizedEmail = runtimeEnv.ADMIN_EMAIL.trim().toLowerCase();
  const seededAdmin = await prisma.user.findUnique({
    where: { email: normalizedEmail },
    select: { id: true, email: true, role: true },
  });

  if (!seededAdmin || seededAdmin.role !== 'ADMIN') {
    throw new Error('Failed to resolve a valid ADMIN owner for demo event seeding.');
  }

  return seededAdmin;
}

async function runSeedDemo({ runtimeEnv = process.env, skipConnect = false } = {}) {
  assertDevelopmentOnly(runtimeEnv);

  if (!skipConnect && /event_booking_test/i.test(env.DATABASE_URL)) {
    throw new Error(
      'Refusing to run demo event seed CLI against test database event_booking_test.'
    );
  }

  if (!skipConnect) {
    await connectDatabaseWithRetry();
  }

  const admin = await resolveDemoEventOwner(runtimeEnv);
  const templates = buildDemoEventTemplates();

  let createdCount = 0;
  let skippedCount = 0;

  for (const template of templates) {
    const validated = createEventSchema.parse({
      eventCode: template.eventCode,
      name: template.name,
      description: template.description,
      venue: template.venue,
      category: template.category,
      eventDate: template.eventDate,
      ticketPrice: template.ticketPrice,
      totalSeats: template.totalSeats,
    });

    if (template.availableSeats < 0 || template.availableSeats > validated.totalSeats) {
      throw new Error(
        `Invalid seeded seat count for ${validated.eventCode}: availableSeats must stay between 0 and totalSeats.`
      );
    }

    const existing = await prisma.event.findUnique({
      where: { eventCode: validated.eventCode },
      select: { id: true },
    });

    if (existing) {
      skippedCount += 1;
      continue;
    }

    await prisma.event.create({
      data: {
        ...validated,
        availableSeats: template.availableSeats,
        createdById: admin.id,
      },
    });
    createdCount += 1;
  }

  logger.info('Development demo event seed finished', {
    adminId: admin.id,
    createdCount,
    skippedCount,
  });

  return {
    adminId: admin.id,
    createdCount,
    skippedCount,
    totalTemplates: templates.length,
  };
}

if (require.main === module) {
  runSeedDemo()
    .then(async (summary) => {
      logger.info('Demo events seeded successfully', summary);
      await disconnectDatabase();
      process.exit(0);
    })
    .catch(async (error) => {
      logger.error('Demo event seed failed', { reason: error.message });
      await disconnectDatabase();
      process.exit(1);
    });
}

module.exports = {
  runSeedDemo,
  buildDemoEventTemplates,
};

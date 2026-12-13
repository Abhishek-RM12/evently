const bcrypt = require('bcryptjs');
const { prisma, disconnectDatabase } = require('../../src/config/prisma');
const { resetTestDatabase } = require('../helpers/dbTestHelper');

describe('Development Demo Events Seed Script (TDD)', () => {
  beforeEach(async () => {
    await resetTestDatabase();
  });

  afterAll(async () => {
    await resetTestDatabase();
    await disconnectDatabase();
  });

  async function createExistingAdmin(email = 'demo.admin@example.com') {
    const passwordHash = await bcrypt.hash('SeedAdminPass123!', 4);
    return prisma.user.create({
      data: {
        name: 'Demo Organizer',
        email,
        passwordHash,
        role: 'ADMIN',
      },
    });
  }

  it('refuses execution in production environment', async () => {
    const { runSeedDemo } = require('../../src/scripts/seedDemoEvents');
    await createExistingAdmin();

    await expect(
      runSeedDemo({
        runtimeEnv: {
          ...process.env,
          NODE_ENV: 'production',
        },
        skipConnect: true,
      })
    ).rejects.toThrow(/development/i);

    expect(await prisma.event.count()).toBe(0);
  });

  it('refuses execution in test environment and other non-development modes', async () => {
    const { runSeedDemo } = require('../../src/scripts/seedDemoEvents');
    await createExistingAdmin();

    await expect(
      runSeedDemo({
        runtimeEnv: {
          ...process.env,
          NODE_ENV: 'test',
        },
        skipConnect: true,
      })
    ).rejects.toThrow(/development/i);

    await expect(
      runSeedDemo({
        runtimeEnv: {
          ...process.env,
          NODE_ENV: 'staging',
        },
        skipConnect: true,
      })
    ).rejects.toThrow(/development/i);

    expect(await prisma.event.count()).toBe(0);
  });

  it('stops with clear admin-setup instructions when no ADMIN exists and ADMIN_* env vars are absent', async () => {
    const { runSeedDemo } = require('../../src/scripts/seedDemoEvents');

    const envWithoutAdmin = { ...process.env, NODE_ENV: 'development' };
    delete envWithoutAdmin.ADMIN_NAME;
    delete envWithoutAdmin.ADMIN_EMAIL;
    delete envWithoutAdmin.ADMIN_PASSWORD;

    await expect(
      runSeedDemo({
        runtimeEnv: envWithoutAdmin,
        skipConnect: true,
      })
    ).rejects.toThrow(/seed:admin/);

    expect(await prisma.event.count()).toBe(0);
    expect(await prisma.user.count()).toBe(0);
  });

  it('seeds 6-8 realistic upcoming events across all required categories in development using existing ADMIN ownership', async () => {
    const { runSeedDemo } = require('../../src/scripts/seedDemoEvents');
    const admin = await createExistingAdmin();

    const result = await runSeedDemo({
      runtimeEnv: {
        ...process.env,
        NODE_ENV: 'development',
      },
      skipConnect: true,
    });

    expect(result.createdCount).toBeGreaterThanOrEqual(6);
    expect(result.createdCount).toBeLessThanOrEqual(8);
    expect(result.skippedCount).toBe(0);
    expect(result.adminId).toBe(admin.id);

    const events = await prisma.event.findMany({
      orderBy: { eventDate: 'asc' },
    });

    expect(events).toHaveLength(result.createdCount);

    const categories = new Set(events.map((event) => event.category));
    expect(categories).toEqual(
      new Set(['Technology', 'Conference', 'Design', 'Music', 'Workshop'])
    );

    const nowMs = Date.now();
    const uniqueCodes = new Set();
    const uniquePrices = new Set();
    const uniqueVenues = new Set();

    for (const event of events) {
      expect(event.createdById).toBe(admin.id);
      expect(event.eventCode).toBe(event.eventCode.toUpperCase());
      uniqueCodes.add(event.eventCode);
      uniqueVenues.add(event.venue);
      uniquePrices.add(event.ticketPrice.toString());
      expect(event.description.length).toBeGreaterThan(20);
      expect(event.eventDate.getTime()).toBeGreaterThan(nowMs);
      expect(Number(event.ticketPrice)).toBeGreaterThanOrEqual(0);
      expect(event.totalSeats).toBeGreaterThanOrEqual(1);
      expect(event.availableSeats).toBeGreaterThanOrEqual(0);
      expect(event.availableSeats).toBeLessThanOrEqual(event.totalSeats);
    }

    expect(uniqueCodes.size).toBe(events.length);
    expect(uniquePrices.size).toBeGreaterThanOrEqual(4);
    expect(uniqueVenues.size).toBeGreaterThanOrEqual(4);
  });

  it('can bootstrap initial ADMIN via provided ADMIN_* env vars and assigns ownership cleanly', async () => {
    const { runSeedDemo } = require('../../src/scripts/seedDemoEvents');

    const result = await runSeedDemo({
      runtimeEnv: {
        ...process.env,
        NODE_ENV: 'development',
        ADMIN_NAME: 'Bootstrap Admin',
        ADMIN_EMAIL: 'bootstrap.admin@example.com',
        ADMIN_PASSWORD: 'BootstrapPassword123!',
      },
      skipConnect: true,
    });

    const createdAdmin = await prisma.user.findUnique({
      where: { email: 'bootstrap.admin@example.com' },
    });

    expect(createdAdmin).not.toBeNull();
    expect(createdAdmin.role).toBe('ADMIN');
    expect(result.adminId).toBe(createdAdmin.id);
    expect(await prisma.event.count({ where: { createdById: createdAdmin.id } })).toBe(
      result.createdCount
    );
  });

  it('is idempotent on repeated runs and preserves existing admin-modified or user-created events', async () => {
    const { runSeedDemo } = require('../../src/scripts/seedDemoEvents');
    const admin = await createExistingAdmin();

    const customEvent = await prisma.event.create({
      data: {
        eventCode: 'CUSTOM-USER-01',
        name: 'Custom Organizer Event',
        description: 'Existing manually created event that must remain untouched.',
        venue: 'Delhi Civic Hall',
        category: 'Technology',
        eventDate: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000),
        ticketPrice: 55,
        totalSeats: 100,
        availableSeats: 75,
        createdById: admin.id,
      },
    });

    const devEnv = { ...process.env, NODE_ENV: 'development' };
    const first = await runSeedDemo({ runtimeEnv: devEnv, skipConnect: true });

    const seededTarget = await prisma.event.findFirst({
      where: { eventCode: { startsWith: 'DEMO-' } },
    });
    await prisma.event.update({
      where: { id: seededTarget.id },
      data: { name: 'Edited By Admin Locally', availableSeats: seededTarget.availableSeats - 2 },
    });

    const second = await runSeedDemo({ runtimeEnv: devEnv, skipConnect: true });

    expect(second.createdCount).toBe(0);
    expect(second.skippedCount).toBe(first.createdCount);

    const totalAfterSecond = await prisma.event.count();
    expect(totalAfterSecond).toBe(first.createdCount + 1);

    const preservedCustom = await prisma.event.findUnique({ where: { id: customEvent.id } });
    expect(preservedCustom.name).toBe('Custom Organizer Event');
    expect(preservedCustom.availableSeats).toBe(75);

    const preservedEditedDemo = await prisma.event.findUnique({ where: { id: seededTarget.id } });
    expect(preservedEditedDemo.name).toBe('Edited By Admin Locally');
  });
});

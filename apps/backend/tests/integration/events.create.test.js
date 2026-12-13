const request = require('supertest');
const bcrypt = require('bcryptjs');
const { app } = require('../../src/app');
const { prisma, disconnectDatabase } = require('../../src/config/prisma');
const { resetTestDatabase } = require('../helpers/dbTestHelper');

describe('POST /api/events (TDD)', () => {
  let adminToken;
  let adminUser;
  let memberToken;

  function getFutureIsoDate(daysAhead = 7) {
    return new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000).toISOString();
  }

  function getPastIsoDate(daysAgo = 2) {
    return new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000).toISOString();
  }

  beforeEach(async () => {
    await resetTestDatabase();

    const adminHash = await bcrypt.hash('AdminPassword123', 4);
    adminUser = await prisma.user.create({
      data: {
        name: 'Event Admin',
        email: 'event.admin@example.com',
        passwordHash: adminHash,
        role: 'ADMIN',
      },
    });

    const adminLogin = await request(app).post('/api/auth/login').send({
      email: 'event.admin@example.com',
      password: 'AdminPassword123',
    });
    adminToken = adminLogin.body.data.token;

    await request(app).post('/api/auth/register').send({
      name: 'Event Member',
      email: 'event.member@example.com',
      password: 'StrongPassword123',
    });
    const memberLogin = await request(app).post('/api/auth/login').send({
      email: 'event.member@example.com',
      password: 'StrongPassword123',
    });
    memberToken = memberLogin.body.data.token;
  });

  afterAll(async () => {
    await resetTestDatabase();
    await disconnectDatabase();
  });

  it('creates an event when requested by ADMIN with valid payload', async () => {
    const eventDate = getFutureIsoDate(10);
    const response = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'CONF-2026-01',
        name: 'Incubyte Tech Summit',
        description: 'Annual software engineering conference.',
        venue: 'Bengaluru Convention Center',
        category: 'Conference',
        eventDate,
        ticketPrice: 49.99,
        totalSeats: 200,
      });

    expect(response.status).toBe(201);
    expect(response.body.success).toBe(true);
    expect(response.body.data.event).toMatchObject({
      eventCode: 'CONF-2026-01',
      name: 'Incubyte Tech Summit',
      venue: 'Bengaluru Convention Center',
      category: 'Conference',
      ticketPrice: 49.99,
      totalSeats: 200,
      availableSeats: 200,
      createdById: adminUser.id,
    });
    expect(response.body.data.event.id).toBeDefined();

    const stored = await prisma.event.findUnique({
      where: { eventCode: 'CONF-2026-01' },
    });
    expect(stored).not.toBeNull();
    expect(stored.availableSeats).toBe(200);
  });

  it('rejects duplicate eventCode with 409 EVENT_CODE_ALREADY_EXISTS', async () => {
    const payload = {
      eventCode: 'DUP-001',
      name: 'First Event',
      venue: 'Main Hall',
      category: 'Workshop',
      eventDate: getFutureIsoDate(5),
      ticketPrice: 25,
      totalSeats: 50,
    };

    const first = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(payload);
    expect(first.status).toBe(201);

    const second = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ ...payload, name: 'Duplicate Event' });

    expect(second.status).toBe(409);
    expect(second.body.error.code).toBe('EVENT_CODE_ALREADY_EXISTS');
  });

  it('rejects missing or invalid fields, negative price, invalid seats, and past dates with 400', async () => {
    const invalidPayloads = [
      { name: 'Missing Fields' },
      {
        eventCode: 'NEG-PRICE',
        name: 'Negative Price Event',
        venue: 'Hall A',
        category: 'Music',
        eventDate: getFutureIsoDate(5),
        ticketPrice: -10,
        totalSeats: 100,
      },
      {
        eventCode: 'ZERO-SEATS',
        name: 'Zero Seats Event',
        venue: 'Hall A',
        category: 'Music',
        eventDate: getFutureIsoDate(5),
        ticketPrice: 10,
        totalSeats: 0,
      },
      {
        eventCode: 'AVAIL-EXCEEDS',
        name: 'Too Many Available Seats',
        venue: 'Hall A',
        category: 'Music',
        eventDate: getFutureIsoDate(5),
        ticketPrice: 10,
        totalSeats: 20,
        availableSeats: 25,
      },
      {
        eventCode: 'PAST-DATE',
        name: 'Past Event',
        venue: 'Hall A',
        category: 'Music',
        eventDate: getPastIsoDate(1),
        ticketPrice: 10,
        totalSeats: 50,
      },
    ];

    for (const payload of invalidPayloads) {
      const response = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(payload);

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
    }
  });

  it('rejects unauthenticated requests (401) and MEMBER requests (403)', async () => {
    const payload = {
      eventCode: 'AUTH-TEST-01',
      name: 'Protected Event',
      venue: 'Auditorium',
      category: 'Tech',
      eventDate: getFutureIsoDate(4),
      ticketPrice: 15,
      totalSeats: 30,
    };

    const unauthRes = await request(app).post('/api/events').send(payload);
    expect(unauthRes.status).toBe(401);

    const memberRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${memberToken}`)
      .send(payload);
    expect(memberRes.status).toBe(403);
    expect(memberRes.body.error.code).toBe('FORBIDDEN');
  });

  it('enforces AUD-L1 numeric boundary limits on totalSeats (min 1, max 2147483647, int)', async () => {
    const basePayload = {
      name: 'Boundary Event',
      venue: 'Boundary Hall',
      category: 'Conference',
      eventDate: getFutureIsoDate(6),
      ticketPrice: 10,
    };

    const minValid = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ ...basePayload, eventCode: 'SEAT-MIN-1', totalSeats: 1 });
    expect(minValid.status).toBe(201);
    expect(minValid.body.data.event.totalSeats).toBe(1);

    const maxValid = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ ...basePayload, eventCode: 'SEAT-MAX-INT', totalSeats: 2147483647 });
    expect(maxValid.status).toBe(201);
    expect(maxValid.body.data.event.totalSeats).toBe(2147483647);

    const invalidCases = [0, 2147483648, 10.5, 'twenty'];
    for (const totalSeats of invalidCases) {
      const invalidRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          ...basePayload,
          eventCode: `SEAT-BAD-${String(totalSeats).replace(/[^a-zA-Z0-9]/g, '')}`,
          totalSeats,
        });
      expect(invalidRes.status).toBe(400);
      expect(invalidRes.body.error.code).toBe('VALIDATION_ERROR');
    }
  });
});

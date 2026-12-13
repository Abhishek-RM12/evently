const request = require('supertest');
const bcrypt = require('bcryptjs');
const { app } = require('../../src/app');
const { prisma, disconnectDatabase } = require('../../src/config/prisma');
const { resetTestDatabase } = require('../helpers/dbTestHelper');

describe('POST /api/events/:id/add-seats (TDD)', () => {
  let adminToken;
  let memberToken;
  let eventRecord;

  function futureIso(days = 7) {
    return new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
  }

  beforeEach(async () => {
    await resetTestDatabase();

    const adminHash = await bcrypt.hash('AdminPassword123', 4);
    await prisma.user.create({
      data: {
        name: 'Seats Admin',
        email: 'seats.admin@example.com',
        passwordHash: adminHash,
        role: 'ADMIN',
      },
    });
    const adminLogin = await request(app).post('/api/auth/login').send({
      email: 'seats.admin@example.com',
      password: 'AdminPassword123',
    });
    adminToken = adminLogin.body.data.token;

    await request(app).post('/api/auth/register').send({
      name: 'Seats Member',
      email: 'seats.member@example.com',
      password: 'StrongPassword123',
    });
    const memberLogin = await request(app).post('/api/auth/login').send({
      email: 'seats.member@example.com',
      password: 'StrongPassword123',
    });
    memberToken = memberLogin.body.data.token;

    const createRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'SEAT-001',
        name: 'Capacity Expansion Event',
        venue: 'Grand Theater',
        category: 'Conference',
        eventDate: futureIso(8),
        ticketPrice: 40,
        totalSeats: 100,
      });
    eventRecord = createRes.body.data.event;
  });

  afterAll(async () => {
    await resetTestDatabase();
    await disconnectDatabase();
  });

  it('allows ADMIN to add seats, updating both totalSeats and availableSeats while preserving booked seats', async () => {
    // Member books 25 seats first -> available = 75, booked = 25
    await request(app)
      .post(`/api/events/${eventRecord.id}/book`)
      .set('Authorization', `Bearer ${memberToken}`)
      .send({ tickets: 25 });

    const response = await request(app)
      .post(`/api/events/${eventRecord.id}/add-seats`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seats: 50 });

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data.event).toMatchObject({
      id: eventRecord.id,
      totalSeats: 150,
      availableSeats: 125,
    });

    const stored = await prisma.event.findUnique({ where: { id: eventRecord.id } });
    expect(stored.totalSeats - stored.availableSeats).toBe(25);
  });

  it('rejects unauthenticated (401) and MEMBER (403) requests', async () => {
    const unauthRes = await request(app)
      .post(`/api/events/${eventRecord.id}/add-seats`)
      .send({ seats: 10 });
    expect(unauthRes.status).toBe(401);

    const memberRes = await request(app)
      .post(`/api/events/${eventRecord.id}/add-seats`)
      .set('Authorization', `Bearer ${memberToken}`)
      .send({ seats: 10 });
    expect(memberRes.status).toBe(403);
    expect(memberRes.body.error.code).toBe('FORBIDDEN');
  });

  it('rejects zero, negative, decimal, missing, and overflowing seat counts', async () => {
    const invalidPayloads = [
      {},
      { seats: 0 },
      { seats: -5 },
      { seats: 4.5 },
      { seats: 2147483647 },
    ];

    for (const payload of invalidPayloads) {
      const response = await request(app)
        .post(`/api/events/${eventRecord.id}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send(payload);
      expect(response.status).toBe(400);
    }

    const unchanged = await prisma.event.findUnique({ where: { id: eventRecord.id } });
    expect(unchanged.totalSeats).toBe(100);
    expect(unchanged.availableSeats).toBe(100);
  });

  it('returns 404 EVENT_NOT_FOUND for unknown event UUID', async () => {
    const response = await request(app)
      .post('/api/events/00000000-0000-4000-8000-000000000000/add-seats')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seats: 10 });

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('EVENT_NOT_FOUND');
  });
});

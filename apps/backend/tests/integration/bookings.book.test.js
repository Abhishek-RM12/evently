const request = require('supertest');
const bcrypt = require('bcryptjs');
const { app } = require('../../src/app');
const { prisma, disconnectDatabase } = require('../../src/config/prisma');
const { resetTestDatabase } = require('../helpers/dbTestHelper');

describe('POST /api/events/:id/book (TDD)', () => {
  let adminUser;
  let adminToken;
  let memberUser;
  let memberToken;
  let futureEvent;
  let pastEvent;

  function futureIso(days = 7) {
    return new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
  }

  beforeEach(async () => {
    await resetTestDatabase();

    const adminHash = await bcrypt.hash('AdminPassword123', 4);
    adminUser = await prisma.user.create({
      data: {
        name: 'Booking Admin',
        email: 'booking.admin@example.com',
        passwordHash: adminHash,
        role: 'ADMIN',
      },
    });
    const adminLogin = await request(app).post('/api/auth/login').send({
      email: 'booking.admin@example.com',
      password: 'AdminPassword123',
    });
    adminToken = adminLogin.body.data.token;

    const regMember = await request(app).post('/api/auth/register').send({
      name: 'Booking Member',
      email: 'booking.member@example.com',
      password: 'StrongPassword123',
    });
    memberUser = regMember.body.data.user;
    const memberLogin = await request(app).post('/api/auth/login').send({
      email: 'booking.member@example.com',
      password: 'StrongPassword123',
    });
    memberToken = memberLogin.body.data.token;

    const createRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'BOOK-001',
        name: 'Booking Test Concert',
        venue: 'Main Arena',
        category: 'Music',
        eventDate: futureIso(5),
        ticketPrice: 49.99,
        totalSeats: 10,
      });
    futureEvent = createRes.body.data.event;

    pastEvent = await prisma.event.create({
      data: {
        eventCode: 'BOOK-PAST',
        name: 'Already Started Event',
        venue: 'Past Hall',
        category: 'Music',
        eventDate: new Date(Date.now() - 60 * 60 * 1000),
        ticketPrice: '30.00',
        totalSeats: 20,
        availableSeats: 20,
        createdById: adminUser.id,
      },
    });
  });

  afterAll(async () => {
    await resetTestDatabase();
    await disconnectDatabase();
  });

  it('allows MEMBER to book available tickets, decrements seats, and snapshots price & total', async () => {
    const response = await request(app)
      .post(`/api/events/${futureEvent.id}/book`)
      .set('Authorization', `Bearer ${memberToken}`)
      .send({ tickets: 3 });

    expect(response.status).toBe(201);
    expect(response.body.success).toBe(true);
    expect(response.body.data.booking).toMatchObject({
      userId: memberUser.id,
      eventId: futureEvent.id,
      quantity: 3,
      unitPriceSnapshot: 49.99,
      totalAmount: 149.97,
      status: 'CONFIRMED',
    });
    expect(response.body.data.booking.id).toBeDefined();
    expect(response.body.data.booking.bookedAt).toBeDefined();

    const updatedEvent = await prisma.event.findUnique({
      where: { id: futureEvent.id },
    });
    expect(updatedEvent.availableSeats).toBe(7);

    // Changing event ticketPrice later preserves historical booking price snapshot
    await request(app)
      .put(`/api/events/${futureEvent.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ ticketPrice: 99.0 });

    const storedBooking = await prisma.booking.findUnique({
      where: { id: response.body.data.booking.id },
    });
    expect(Number(storedBooking.unitPriceSnapshot)).toBe(49.99);
    expect(Number(storedBooking.totalAmount)).toBe(149.97);
  });

  it('rejects unauthenticated requests (401) and ADMIN booking attempts (403)', async () => {
    const unauthRes = await request(app)
      .post(`/api/events/${futureEvent.id}/book`)
      .send({ tickets: 1 });
    expect(unauthRes.status).toBe(401);

    const adminRes = await request(app)
      .post(`/api/events/${futureEvent.id}/book`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ tickets: 1 });
    expect(adminRes.status).toBe(403);
    expect(adminRes.body.error.code).toBe('FORBIDDEN');
  });

  it('rejects zero, negative, decimal, and missing ticket quantities with 400 VALIDATION_ERROR', async () => {
    const invalidPayloads = [{}, { tickets: 0 }, { tickets: -2 }, { tickets: 1.5 }];

    for (const payload of invalidPayloads) {
      const response = await request(app)
        .post(`/api/events/${futureEvent.id}/book`)
        .set('Authorization', `Bearer ${memberToken}`)
        .send(payload);

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    }

    const unchangedEvent = await prisma.event.findUnique({
      where: { id: futureEvent.id },
    });
    expect(unchangedEvent.availableSeats).toBe(10);
  });

  it('rejects booking more tickets than available without deducting seats (409 INSUFFICIENT_SEATS)', async () => {
    const response = await request(app)
      .post(`/api/events/${futureEvent.id}/book`)
      .set('Authorization', `Bearer ${memberToken}`)
      .send({ tickets: 11 });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('INSUFFICIENT_SEATS');

    const unchangedEvent = await prisma.event.findUnique({
      where: { id: futureEvent.id },
    });
    expect(unchangedEvent.availableSeats).toBe(10);
  });

  it('rejects booking a past or already-started event without altering seats (409 EVENT_ALREADY_STARTED)', async () => {
    const response = await request(app)
      .post(`/api/events/${pastEvent.id}/book`)
      .set('Authorization', `Bearer ${memberToken}`)
      .send({ tickets: 2 });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('EVENT_ALREADY_STARTED');

    const unchangedPast = await prisma.event.findUnique({
      where: { id: pastEvent.id },
    });
    expect(unchangedPast.availableSeats).toBe(20);
  });

  it('returns 404 EVENT_NOT_FOUND for missing event UUID and 400 for invalid UUID', async () => {
    const missingRes = await request(app)
      .post('/api/events/00000000-0000-4000-8000-000000000000/book')
      .set('Authorization', `Bearer ${memberToken}`)
      .send({ tickets: 1 });
    expect(missingRes.status).toBe(404);
    expect(missingRes.body.error.code).toBe('EVENT_NOT_FOUND');

    const badIdRes = await request(app)
      .post('/api/events/not-a-uuid/book')
      .set('Authorization', `Bearer ${memberToken}`)
      .send({ tickets: 1 });
    expect(badIdRes.status).toBe(400);
    expect(badIdRes.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('allows booking exact DECIMAL(12,2) maximum total (9999999999.99) and rejects overflow cleanly without altering DB', async () => {
    const exactBoundaryRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'PRICE-BOUNDARY',
        name: 'Exact Boundary Event',
        venue: 'Vault Hall',
        category: 'Conference',
        eventDate: futureIso(8),
        ticketPrice: 99009900.99,
        totalSeats: 500,
      });
    expect(exactBoundaryRes.status).toBe(201);
    const exactEvent = exactBoundaryRes.body.data.event;

    // 99,009,900.99 * 101 = 9,999,999,999.99 (exact DECIMAL(12,2) ceiling)
    const okBooking = await request(app)
      .post(`/api/events/${exactEvent.id}/book`)
      .set('Authorization', `Bearer ${memberToken}`)
      .send({ tickets: 101 });
    expect(okBooking.status).toBe(201);
    expect(okBooking.body.data.booking.totalAmount).toBe(9999999999.99);

    const overflowEventRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'PRICE-OVERFLOW',
        name: 'Overflow Guard Event',
        venue: 'Vault Hall',
        category: 'Conference',
        eventDate: futureIso(9),
        ticketPrice: 10000000.0,
        totalSeats: 2000,
      });
    expect(overflowEventRes.status).toBe(201);
    const overflowEvent = overflowEventRes.body.data.event;

    // 10,000,000.00 * 1,000 = 10,000,000,000.00 ($0.01 above DECIMAL(12,2) max)
    const overflowRes = await request(app)
      .post(`/api/events/${overflowEvent.id}/book`)
      .set('Authorization', `Bearer ${memberToken}`)
      .send({ tickets: 1000 });

    expect(overflowRes.status).toBe(400);
    expect(overflowRes.body.success).toBe(false);
    expect(overflowRes.body.error.code).toBe('BOOKING_AMOUNT_OVERFLOW');

    const storedAfterOverflow = await prisma.event.findUnique({
      where: { id: overflowEvent.id },
    });
    expect(storedAfterOverflow.availableSeats).toBe(2000);

    const bookingCountAfterOverflow = await prisma.booking.count({
      where: { eventId: overflowEvent.id },
    });
    expect(bookingCountAfterOverflow).toBe(0);
  });
});

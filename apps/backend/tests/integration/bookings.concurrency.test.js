const request = require('supertest');
const bcrypt = require('bcryptjs');
const { app } = require('../../src/app');
const { prisma, disconnectDatabase } = require('../../src/config/prisma');
const { resetTestDatabase } = require('../helpers/dbTestHelper');

describe('Phase 3A Booking, Seat Addition & Cancellation Concurrency (MySQL InnoDB)', () => {
  let adminToken;
  let memberAToken;
  let memberBToken;

  function futureIso(days = 10) {
    return new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
  }

  async function createTestEvent(eventCode, totalSeats) {
    const res = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode,
        name: `Concurrency Event ${eventCode}`,
        venue: 'Concurrency Hall',
        category: 'Conference',
        eventDate: futureIso(10),
        ticketPrice: 50,
        totalSeats,
      });
    return res.body.data.event;
  }

  beforeEach(async () => {
    await resetTestDatabase();

    const adminHash = await bcrypt.hash('AdminPassword123', 4);
    await prisma.user.create({
      data: {
        name: 'Conc Admin',
        email: 'conc.admin@example.com',
        passwordHash: adminHash,
        role: 'ADMIN',
      },
    });
    const adminLogin = await request(app).post('/api/auth/login').send({
      email: 'conc.admin@example.com',
      password: 'AdminPassword123',
    });
    adminToken = adminLogin.body.data.token;

    await request(app).post('/api/auth/register').send({
      name: 'Conc Member A',
      email: 'conc.a@example.com',
      password: 'StrongPassword123',
    });
    const loginA = await request(app).post('/api/auth/login').send({
      email: 'conc.a@example.com',
      password: 'StrongPassword123',
    });
    memberAToken = loginA.body.data.token;

    await request(app).post('/api/auth/register').send({
      name: 'Conc Member B',
      email: 'conc.b@example.com',
      password: 'StrongPassword123',
    });
    const loginB = await request(app).post('/api/auth/login').send({
      email: 'conc.b@example.com',
      password: 'StrongPassword123',
    });
    memberBToken = loginB.body.data.token;
  });

  afterAll(async () => {
    await resetTestDatabase();
    await disconnectDatabase();
  });

  it('1. prevents overselling when two members concurrently book the last available seat', async () => {
    const evt = await createTestEvent('CONC-LAST-1', 1);

    const [resA, resB] = await Promise.all([
      request(app)
        .post(`/api/events/${evt.id}/book`)
        .set('Authorization', `Bearer ${memberAToken}`)
        .send({ tickets: 1 }),
      request(app)
        .post(`/api/events/${evt.id}/book`)
        .set('Authorization', `Bearer ${memberBToken}`)
        .send({ tickets: 1 }),
    ]);

    const statuses = [resA.status, resB.status].sort((a, b) => a - b);
    expect(statuses).toEqual([201, 409]);

    const failedRes = resA.status === 409 ? resA : resB;
    expect(failedRes.body.error.code).toBe('INSUFFICIENT_SEATS');

    const storedEvent = await prisma.event.findUnique({ where: { id: evt.id } });
    expect(storedEvent.availableSeats).toBe(0);

    const confirmedBookings = await prisma.booking.findMany({
      where: { eventId: evt.id, status: 'CONFIRMED' },
    });
    expect(confirmedBookings).toHaveLength(1);
  });

  it('2. prevents overselling when two members concurrently book partial remaining capacity', async () => {
    const evt = await createTestEvent('CONC-LIM-5', 5);

    const [resA, resB] = await Promise.all([
      request(app)
        .post(`/api/events/${evt.id}/book`)
        .set('Authorization', `Bearer ${memberAToken}`)
        .send({ tickets: 4 }),
      request(app)
        .post(`/api/events/${evt.id}/book`)
        .set('Authorization', `Bearer ${memberBToken}`)
        .send({ tickets: 4 }),
    ]);

    const statuses = [resA.status, resB.status].sort((a, b) => a - b);
    expect(statuses).toEqual([201, 409]);

    const storedEvent = await prisma.event.findUnique({ where: { id: evt.id } });
    expect(storedEvent.availableSeats).toBe(1);

    const agg = await prisma.booking.aggregate({
      where: { eventId: evt.id, status: 'CONFIRMED' },
      _sum: { quantity: true },
    });
    expect(agg._sum.quantity).toBe(4);
    expect(agg._sum.quantity).toBeLessThanOrEqual(storedEvent.totalSeats);
  });

  it('3. prevents duplicate cancellation and double seat restoration under concurrent cancel requests', async () => {
    const evt = await createTestEvent('CONC-CANCEL', 10);

    const bookRes = await request(app)
      .post(`/api/events/${evt.id}/book`)
      .set('Authorization', `Bearer ${memberAToken}`)
      .send({ tickets: 4 });
    const bookingId = bookRes.body.data.booking.id;

    const [cancelA, cancelB] = await Promise.all([
      request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${memberAToken}`),
      request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${memberAToken}`),
    ]);

    const statuses = [cancelA.status, cancelB.status].sort((a, b) => a - b);
    expect(statuses).toEqual([200, 409]);

    const rejected = cancelA.status === 409 ? cancelA : cancelB;
    expect(rejected.body.error.code).toBe('BOOKING_ALREADY_CANCELLED');

    const storedEvent = await prisma.event.findUnique({ where: { id: evt.id } });
    expect(storedEvent.availableSeats).toBe(10);

    const storedBooking = await prisma.booking.findUnique({
      where: { id: bookingId },
    });
    expect(storedBooking.status).toBe('CANCELLED');
  });

  it('4. preserves exact total and available capacity during concurrent bookings and admin add-seats', async () => {
    const evt = await createTestEvent('CONC-ADD-SEATS', 20);

    const results = await Promise.all([
      request(app)
        .post(`/api/events/${evt.id}/book`)
        .set('Authorization', `Bearer ${memberAToken}`)
        .send({ tickets: 3 }),
      request(app)
        .post(`/api/events/${evt.id}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 30 }),
      request(app)
        .post(`/api/events/${evt.id}/book`)
        .set('Authorization', `Bearer ${memberBToken}`)
        .send({ tickets: 5 }),
      request(app)
        .post(`/api/events/${evt.id}/book`)
        .set('Authorization', `Bearer ${memberAToken}`)
        .send({ tickets: 2 }),
    ]);

    for (const res of results) {
      expect([200, 201]).toContain(res.status);
    }

    const storedEvent = await prisma.event.findUnique({ where: { id: evt.id } });
    expect(storedEvent.totalSeats).toBe(50);

    const agg = await prisma.booking.aggregate({
      where: { eventId: evt.id, status: 'CONFIRMED' },
      _sum: { quantity: true },
    });
    expect(agg._sum.quantity).toBe(10);
    expect(storedEvent.availableSeats).toBe(storedEvent.totalSeats - agg._sum.quantity);
  });

  it('5. preserves exact available seat count during concurrent bookings and cancellations', async () => {
    const evt = await createTestEvent('CONC-MIX', 10);

    const b1 = await request(app)
      .post(`/api/events/${evt.id}/book`)
      .set('Authorization', `Bearer ${memberAToken}`)
      .send({ tickets: 4 });
    const b2 = await request(app)
      .post(`/api/events/${evt.id}/book`)
      .set('Authorization', `Bearer ${memberAToken}`)
      .send({ tickets: 3 });

    // Available is now 3. Concurrently cancel b1 (+4) & b2 (+3) while memberB attempts two bookings (3 and 4).
    const concurrentOps = await Promise.all([
      request(app)
        .post(`/api/bookings/${b1.body.data.booking.id}/cancel`)
        .set('Authorization', `Bearer ${memberAToken}`),
      request(app)
        .post(`/api/events/${evt.id}/book`)
        .set('Authorization', `Bearer ${memberBToken}`)
        .send({ tickets: 3 }),
      request(app)
        .post(`/api/bookings/${b2.body.data.booking.id}/cancel`)
        .set('Authorization', `Bearer ${memberAToken}`),
      request(app)
        .post(`/api/events/${evt.id}/book`)
        .set('Authorization', `Bearer ${memberBToken}`)
        .send({ tickets: 4 }),
    ]);

    expect(concurrentOps[0].status).toBe(200);
    expect(concurrentOps[2].status).toBe(200);
    expect([201, 409]).toContain(concurrentOps[1].status);
    expect([201, 409]).toContain(concurrentOps[3].status);

    const storedEvent = await prisma.event.findUnique({ where: { id: evt.id } });
    const agg = await prisma.booking.aggregate({
      where: { eventId: evt.id, status: 'CONFIRMED' },
      _sum: { quantity: true },
    });
    const confirmedTickets = agg._sum.quantity || 0;

    expect(storedEvent.availableSeats).toBe(storedEvent.totalSeats - confirmedTickets);
    expect(storedEvent.availableSeats).toBeGreaterThanOrEqual(0);
    expect(storedEvent.availableSeats).toBeLessThanOrEqual(storedEvent.totalSeats);
  });
});

const request = require('supertest');
const bcrypt = require('bcryptjs');
const { app } = require('../../src/app');
const { prisma, disconnectDatabase } = require('../../src/config/prisma');
const { resetTestDatabase } = require('../helpers/dbTestHelper');

describe('GET /api/bookings/me & POST /api/bookings/:id/cancel (TDD)', () => {
  let adminUser;
  let adminToken;
  let memberA;
  let memberAToken;
  let memberBToken;
  let event1;
  let event2;

  function futureIso(days = 7) {
    return new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
  }

  beforeEach(async () => {
    await resetTestDatabase();

    const adminHash = await bcrypt.hash('AdminPassword123', 4);
    adminUser = await prisma.user.create({
      data: {
        name: 'History Admin',
        email: 'history.admin@example.com',
        passwordHash: adminHash,
        role: 'ADMIN',
      },
    });
    const adminLogin = await request(app).post('/api/auth/login').send({
      email: 'history.admin@example.com',
      password: 'AdminPassword123',
    });
    adminToken = adminLogin.body.data.token;

    const regA = await request(app).post('/api/auth/register').send({
      name: 'Member Alpha',
      email: 'alpha@example.com',
      password: 'StrongPassword123',
    });
    memberA = regA.body.data.user;
    const loginA = await request(app).post('/api/auth/login').send({
      email: 'alpha@example.com',
      password: 'StrongPassword123',
    });
    memberAToken = loginA.body.data.token;

    await request(app).post('/api/auth/register').send({
      name: 'Member Beta',
      email: 'beta@example.com',
      password: 'StrongPassword123',
    });
    const loginB = await request(app).post('/api/auth/login').send({
      email: 'beta@example.com',
      password: 'StrongPassword123',
    });
    memberBToken = loginB.body.data.token;

    const res1 = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'HIST-001',
        name: 'Summit One',
        venue: 'Hall 1',
        category: 'Conference',
        eventDate: futureIso(6),
        ticketPrice: 50,
        totalSeats: 30,
      });
    event1 = res1.body.data.event;

    const res2 = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'HIST-002',
        name: 'Concert Two',
        venue: 'Hall 2',
        category: 'Music',
        eventDate: futureIso(9),
        ticketPrice: 75,
        totalSeats: 20,
      });
    event2 = res2.body.data.event;
  });

  afterAll(async () => {
    await resetTestDatabase();
    await disconnectDatabase();
  });

  describe('GET /api/bookings/me', () => {
    it('returns only the authenticated user bookings (confirmed & cancelled) sorted newest-first with pagination', async () => {
      const b1 = await request(app)
        .post(`/api/events/${event1.id}/book`)
        .set('Authorization', `Bearer ${memberAToken}`)
        .send({ tickets: 2 });

      await new Promise((r) => setTimeout(r, 25));

      const b2 = await request(app)
        .post(`/api/events/${event2.id}/book`)
        .set('Authorization', `Bearer ${memberAToken}`)
        .send({ tickets: 1 });

      await new Promise((r) => setTimeout(r, 25));

      const b3 = await request(app)
        .post(`/api/events/${event1.id}/book`)
        .set('Authorization', `Bearer ${memberAToken}`)
        .send({ tickets: 1 });

      // Another user's booking must not appear in memberA's history
      await request(app)
        .post(`/api/events/${event1.id}/book`)
        .set('Authorization', `Bearer ${memberBToken}`)
        .send({ tickets: 4 });

      // Cancel one booking so history contains both CONFIRMED and CANCELLED
      await request(app)
        .post(`/api/bookings/${b1.body.data.booking.id}/cancel`)
        .set('Authorization', `Bearer ${memberAToken}`);

      const page1 = await request(app)
        .get('/api/bookings/me?page=1&limit=2')
        .set('Authorization', `Bearer ${memberAToken}`);

      expect(page1.status).toBe(200);
      expect(page1.body.success).toBe(true);
      expect(page1.body.meta).toMatchObject({
        page: 1,
        limit: 2,
        total: 3,
        totalPages: 2,
      });
      expect(page1.body.data.bookings).toHaveLength(2);
      expect(page1.body.data.bookings[0].id).toBe(b3.body.data.booking.id);
      expect(page1.body.data.bookings[1].id).toBe(b2.body.data.booking.id);
      expect(page1.body.data.bookings[0].event).toMatchObject({
        id: event1.id,
        eventCode: 'HIST-001',
        name: 'Summit One',
      });
      expect(page1.body.data.bookings[0].user).toBeUndefined();

      const page2 = await request(app)
        .get('/api/bookings/me?page=2&limit=2')
        .set('Authorization', `Bearer ${memberAToken}`);

      expect(page2.status).toBe(200);
      expect(page2.body.data.bookings).toHaveLength(1);
      expect(page2.body.data.bookings[0].id).toBe(b1.body.data.booking.id);
      expect(page2.body.data.bookings[0].status).toBe('CANCELLED');
    });

    it('rejects unauthenticated (401) and ADMIN (403) requests', async () => {
      const unauth = await request(app).get('/api/bookings/me');
      expect(unauth.status).toBe(401);

      const adminRes = await request(app)
        .get('/api/bookings/me')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(adminRes.status).toBe(403);
    });
  });

  describe('POST /api/bookings/:id/cancel', () => {
    it('allows booking owner to cancel before event start, retains history, and restores seats once', async () => {
      const bookRes = await request(app)
        .post(`/api/events/${event1.id}/book`)
        .set('Authorization', `Bearer ${memberAToken}`)
        .send({ tickets: 5 });
      const bookingId = bookRes.body.data.booking.id;

      let evt = await prisma.event.findUnique({ where: { id: event1.id } });
      expect(evt.availableSeats).toBe(25);

      const cancelRes = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${memberAToken}`);

      expect(cancelRes.status).toBe(200);
      expect(cancelRes.body.success).toBe(true);
      expect(cancelRes.body.data.booking).toMatchObject({
        id: bookingId,
        status: 'CANCELLED',
        quantity: 5,
      });
      expect(cancelRes.body.data.booking.cancelledAt).toBeDefined();

      evt = await prisma.event.findUnique({ where: { id: event1.id } });
      expect(evt.availableSeats).toBe(30);

      const stored = await prisma.booking.findUnique({ where: { id: bookingId } });
      expect(stored).not.toBeNull();
      expect(stored.status).toBe('CANCELLED');

      // Duplicate cancellation rejected and seats NOT restored twice
      const secondCancel = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${memberAToken}`);
      expect(secondCancel.status).toBe(409);
      expect(secondCancel.body.error.code).toBe('BOOKING_ALREADY_CANCELLED');

      evt = await prisma.event.findUnique({ where: { id: event1.id } });
      expect(evt.availableSeats).toBe(30);
    });

    it('rejects cancellation by another user (403) without modifying booking or seats', async () => {
      const bookRes = await request(app)
        .post(`/api/events/${event1.id}/book`)
        .set('Authorization', `Bearer ${memberAToken}`)
        .send({ tickets: 4 });
      const bookingId = bookRes.body.data.booking.id;

      const otherCancel = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${memberBToken}`);

      expect(otherCancel.status).toBe(403);
      expect(otherCancel.body.error.code).toBe('FORBIDDEN');

      const stored = await prisma.booking.findUnique({ where: { id: bookingId } });
      expect(stored.status).toBe('CONFIRMED');
      const evt = await prisma.event.findUnique({ where: { id: event1.id } });
      expect(evt.availableSeats).toBe(26);
    });

    it('rejects unauthenticated (401), missing booking (404), and invalid UUID (400)', async () => {
      const unauth = await request(app).post(
        '/api/bookings/00000000-0000-4000-8000-000000000000/cancel'
      );
      expect(unauth.status).toBe(401);

      const missing = await request(app)
        .post('/api/bookings/00000000-0000-4000-8000-000000000000/cancel')
        .set('Authorization', `Bearer ${memberAToken}`);
      expect(missing.status).toBe(404);
      expect(missing.body.error.code).toBe('BOOKING_NOT_FOUND');

      const invalid = await request(app)
        .post('/api/bookings/not-a-uuid/cancel')
        .set('Authorization', `Bearer ${memberAToken}`);
      expect(invalid.status).toBe(400);
      expect(invalid.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('rejects cancellation after event start (409 EVENT_ALREADY_STARTED) without changing records', async () => {
      const pastStartedEvent = await prisma.event.create({
        data: {
          eventCode: 'STARTED-CANCEL',
          name: 'Started Event',
          venue: 'Arena',
          category: 'Music',
          eventDate: new Date(Date.now() - 10 * 60 * 1000),
          ticketPrice: '50.00',
          totalSeats: 20,
          availableSeats: 17,
          createdById: adminUser.id,
        },
      });

      const booking = await prisma.booking.create({
        data: {
          userId: memberA.id,
          eventId: pastStartedEvent.id,
          quantity: 3,
          unitPriceSnapshot: '50.00',
          totalAmount: '150.00',
          status: 'CONFIRMED',
        },
      });

      const cancelRes = await request(app)
        .post(`/api/bookings/${booking.id}/cancel`)
        .set('Authorization', `Bearer ${memberAToken}`);

      expect(cancelRes.status).toBe(409);
      expect(cancelRes.body.error.code).toBe('EVENT_ALREADY_STARTED');

      const unchangedBooking = await prisma.booking.findUnique({
        where: { id: booking.id },
      });
      expect(unchangedBooking.status).toBe('CONFIRMED');

      const unchangedEvent = await prisma.event.findUnique({
        where: { id: pastStartedEvent.id },
      });
      expect(unchangedEvent.availableSeats).toBe(17);
    });
  });
});

const request = require('supertest');
const bcrypt = require('bcryptjs');
const { app } = require('../../src/app');
const { prisma, disconnectDatabase } = require('../../src/config/prisma');
const { resetTestDatabase } = require('../helpers/dbTestHelper');

describe('Phase 2.2 Event Management Hardening (TDD)', () => {
  let adminUser;
  let adminToken;
  let memberToken;
  let futureEvent;
  let pastEvent;

  function futureIso(days = 10) {
    return new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
  }

  function pastDate(daysAgo = 3) {
    return new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000);
  }

  beforeEach(async () => {
    await resetTestDatabase();

    const adminHash = await bcrypt.hash('AdminPassword123', 4);
    adminUser = await prisma.user.create({
      data: {
        name: 'Hardening Admin',
        email: 'hardening.admin@example.com',
        passwordHash: adminHash,
        role: 'ADMIN',
      },
    });
    const adminLogin = await request(app).post('/api/auth/login').send({
      email: 'hardening.admin@example.com',
      password: 'AdminPassword123',
    });
    adminToken = adminLogin.body.data.token;

    await request(app).post('/api/auth/register').send({
      name: 'Hardening Member',
      email: 'hardening.member@example.com',
      password: 'StrongPassword123',
    });
    const memberLogin = await request(app).post('/api/auth/login').send({
      email: 'hardening.member@example.com',
      password: 'StrongPassword123',
    });
    memberToken = memberLogin.body.data.token;

    const createRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'HARD-001',
        name: 'Hardening Summit',
        description: 'Concurrency and security verification.',
        venue: 'Bengaluru Hall',
        category: 'Conference',
        eventDate: futureIso(10),
        ticketPrice: 50,
        totalSeats: 100,
      });
    futureEvent = createRes.body.data.event;

    pastEvent = await prisma.event.create({
      data: {
        eventCode: 'HARD-PAST',
        name: 'Past Archive Event',
        venue: 'Old Auditorium',
        category: 'Conference',
        eventDate: pastDate(5),
        ticketPrice: '25.00',
        totalSeats: 50,
        availableSeats: 20,
        createdById: adminUser.id,
      },
    });
  });

  afterAll(async () => {
    await resetTestDatabase();
    await disconnectDatabase();
  });

  describe('Task 1 (H1) — Transaction-safe capacity updates & concurrency', () => {
    it('supports increasing, reducing above booked, reducing to exact booked, rejecting below booked, and unrelated updates', async () => {
      // Simulate 25 booked seats (available = 75 of 100)
      await prisma.event.update({
        where: { id: futureEvent.id },
        data: { availableSeats: 75 },
      });

      // Increase capacity 100 -> 140 => available = 115
      const incRes = await request(app)
        .put(`/api/events/${futureEvent.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ totalSeats: 140 });
      expect(incRes.status).toBe(200);
      expect(incRes.body.data.event).toMatchObject({
        totalSeats: 140,
        availableSeats: 115,
      });

      // Reduce capacity 140 -> 60 (above 25 booked) => available = 35
      const decAboveRes = await request(app)
        .put(`/api/events/${futureEvent.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ totalSeats: 60 });
      expect(decAboveRes.status).toBe(200);
      expect(decAboveRes.body.data.event).toMatchObject({
        totalSeats: 60,
        availableSeats: 35,
      });

      // Reduce capacity exactly to booked seats (25) => available = 0
      const decExactRes = await request(app)
        .put(`/api/events/${futureEvent.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ totalSeats: 25 });
      expect(decExactRes.status).toBe(200);
      expect(decExactRes.body.data.event).toMatchObject({
        totalSeats: 25,
        availableSeats: 0,
      });

      // Reject reducing capacity below 25 booked seats
      const decBelowRes = await request(app)
        .put(`/api/events/${futureEvent.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ totalSeats: 24 });
      expect(decBelowRes.status).toBe(400);
      expect(decBelowRes.body.error.code).toBe('INVALID_SEAT_CONFIGURATION');

      // Update unrelated field without changing seat counts
      const unrelatedRes = await request(app)
        .put(`/api/events/${futureEvent.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ venue: 'Updated Venue Only' });
      expect(unrelatedRes.status).toBe(200);
      expect(unrelatedRes.body.data.event).toMatchObject({
        venue: 'Updated Venue Only',
        totalSeats: 25,
        availableSeats: 0,
      });
    });

    it('serializes two concurrent admin capacity updates without losing booked seat delta', async () => {
      await prisma.event.update({
        where: { id: futureEvent.id },
        data: { availableSeats: 80 }, // 20 booked seats
      });

      const [resA, resB] = await Promise.all([
        request(app)
          .put(`/api/events/${futureEvent.id}`)
          .set('Authorization', `Bearer ${adminToken}`)
          .send({ totalSeats: 150 }),
        request(app)
          .put(`/api/events/${futureEvent.id}`)
          .set('Authorization', `Bearer ${adminToken}`)
          .send({ totalSeats: 120 }),
      ]);

      expect(resA.status).toBe(200);
      expect(resB.status).toBe(200);

      const finalEvent = await prisma.event.findUnique({
        where: { id: futureEvent.id },
      });
      // Regardless of commit order, 20 booked seats MUST be preserved
      expect([150, 120]).toContain(finalEvent.totalSeats);
      expect(finalEvent.totalSeats - finalEvent.availableSeats).toBe(20);
    });

    it('does not lose a concurrent booking-like seat decrement during an admin capacity update', async () => {
      // Event starts with 100/100 seats.
      // Tx1 acquires FOR UPDATE lock, holds briefly while PUT totalSeats=150 arrives,
      // then decrements 5 seats and commits.
      // With SELECT ... FOR UPDATE in updateEvent, PUT must wait and yield 150 total / 145 available.
      const bookingLikeTx = prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id, available_seats FROM events WHERE id = ${futureEvent.id} FOR UPDATE`;
        await new Promise((resolve) => setTimeout(resolve, 150));
        await tx.$executeRaw`
          UPDATE events
          SET available_seats = available_seats - 5, updated_at = NOW(3)
          WHERE id = ${futureEvent.id} AND available_seats >= 5
        `;
      });

      const adminUpdatePromise = (async () => {
        await new Promise((resolve) => setTimeout(resolve, 40));
        return request(app)
          .put(`/api/events/${futureEvent.id}`)
          .set('Authorization', `Bearer ${adminToken}`)
          .send({ totalSeats: 150 });
      })();

      const [, adminRes] = await Promise.all([bookingLikeTx, adminUpdatePromise]);
      expect(adminRes.status).toBe(200);

      const finalEvent = await prisma.event.findUnique({
        where: { id: futureEvent.id },
      });
      expect(finalEvent.totalSeats).toBe(150);
      expect(finalEvent.availableSeats).toBe(145);
    });
  });

  describe('Task 2 (H2) — Restrict includePast=true to ADMIN', () => {
    it('allows public upcoming browsing and blocks public/MEMBER includePast=true with 403 on list & search', async () => {
      const publicOk = await request(app).get('/api/events');
      expect(publicOk.status).toBe(200);
      expect(publicOk.body.data.events.map((e) => e.id)).not.toContain(pastEvent.id);

      const publicListPast = await request(app).get('/api/events?includePast=true');
      expect(publicListPast.status).toBe(403);
      expect(publicListPast.body.error.code).toBe('FORBIDDEN');

      const publicSearchPast = await request(app).get(
        '/api/events/search?q=Archive&includePast=true'
      );
      expect(publicSearchPast.status).toBe(403);
      expect(publicSearchPast.body.error.code).toBe('FORBIDDEN');

      const memberListPast = await request(app)
        .get('/api/events?includePast=true')
        .set('Authorization', `Bearer ${memberToken}`);
      expect(memberListPast.status).toBe(403);
      expect(memberListPast.body.error.code).toBe('FORBIDDEN');

      const memberSearchPast = await request(app)
        .get('/api/events/search?q=Archive&includePast=true')
        .set('Authorization', `Bearer ${memberToken}`);
      expect(memberSearchPast.status).toBe(403);
      expect(memberSearchPast.body.error.code).toBe('FORBIDDEN');
    });

    it('allows ADMIN to retrieve past events with includePast=true on both list and search', async () => {
      const adminList = await request(app)
        .get('/api/events?includePast=true')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(adminList.status).toBe(200);
      expect(adminList.body.data.events.map((e) => e.id)).toContain(pastEvent.id);

      const adminSearch = await request(app)
        .get('/api/events/search?q=Archive&includePast=true')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(adminSearch.status).toBe(200);
      expect(adminSearch.body.data.events.map((e) => e.id)).toContain(pastEvent.id);
    });
  });

  describe('Task 3 (H3) — Database total_seats >= 1 CHECK constraint', () => {
    it('rejects total_seats = 0 directly at the MySQL constraint layer', async () => {
      await expect(
        prisma.event.create({
          data: {
            eventCode: 'DB-ZERO-SEATS',
            name: 'Zero Seat DB Test',
            venue: 'DB Hall',
            category: 'Test',
            eventDate: new Date(futureIso(5)),
            ticketPrice: '10.00',
            totalSeats: 0,
            availableSeats: 0,
            createdById: adminUser.id,
          },
        })
      ).rejects.toThrow(/chk_events_total_seats_positive|3819/);
    });
  });

  describe('Task 4 (M1) — Search dateFrom/dateTo & minPrice/maxPrice validation', () => {
    it('rejects dateFrom > dateTo and minPrice > maxPrice with 400 VALIDATION_ERROR', async () => {
      const badDateRange = await request(app).get(
        '/api/events/search?dateFrom=2027-06-15T00:00:00.000Z&dateTo=2027-06-01T00:00:00.000Z'
      );
      expect(badDateRange.status).toBe(400);
      expect(badDateRange.body.error.code).toBe('VALIDATION_ERROR');

      const badPriceRange = await request(app).get(
        '/api/events/search?minPrice=100&maxPrice=20'
      );
      expect(badPriceRange.status).toBe(400);
      expect(badPriceRange.body.error.code).toBe('VALIDATION_ERROR');

      const validDateRange = await request(app).get(
        `/api/events/search?dateFrom=${encodeURIComponent(futureIso(1))}&dateTo=${encodeURIComponent(futureIso(20))}`
      );
      expect(validDateRange.status).toBe(200);
      expect(validDateRange.body.data.events.map((e) => e.id)).toContain(futureEvent.id);
    });
  });

  describe('Task 5 (M2) — Public DTO omits createdById & internal user info', () => {
    it('omits createdById and user PII from public list, search, and detail responses', async () => {
      const listRes = await request(app).get('/api/events');
      const searchRes = await request(app).get('/api/events/search?q=Hardening');
      const detailRes = await request(app).get(`/api/events/${futureEvent.id}`);

      for (const evt of [
        listRes.body.data.events[0],
        searchRes.body.data.events[0],
        detailRes.body.data.event,
      ]) {
        expect(evt.createdById).toBeUndefined();
        expect(evt.createdBy).toBeUndefined();
      }
    });
  });

  describe('Task 6 (M3) & Task 7 — Validation & availableSeats/ticketPrice protection', () => {
    it('rejects direct availableSeats updates on PUT /api/events/:id', async () => {
      const directOnly = await request(app)
        .put(`/api/events/${futureEvent.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ availableSeats: 99 });
      expect(directOnly.status).toBe(400);
      expect(directOnly.body.error.code).toBe('VALIDATION_ERROR');

      const mixed = await request(app)
        .put(`/api/events/${futureEvent.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'Attempt Bypass', availableSeats: 99 });
      expect(mixed.status).toBe(400);
      expect(mixed.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('rejects ticketPrice with >2 decimal places and preserves zero-price events', async () => {
      const badCreatePrice = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'PREC-CREATE',
          name: 'Precision Test',
          venue: 'Hall',
          category: 'Tech',
          eventDate: futureIso(5),
          ticketPrice: 12.345,
          totalSeats: 20,
        });
      expect(badCreatePrice.status).toBe(400);
      expect(badCreatePrice.body.error.code).toBe('VALIDATION_ERROR');

      const badUpdatePrice = await request(app)
        .put(`/api/events/${futureEvent.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ticketPrice: 19.999 });
      expect(badUpdatePrice.status).toBe(400);
      expect(badUpdatePrice.body.error.code).toBe('VALIDATION_ERROR');

      const freeEventRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'FREE-001',
          name: 'Community Meetup',
          venue: 'Open Space',
          category: 'Technology',
          eventDate: futureIso(6),
          ticketPrice: 0,
          totalSeats: 40,
        });
      expect(freeEventRes.status).toBe(201);
      expect(freeEventRes.body.data.event.ticketPrice).toBe(0);
    });

    it('rejects PUT with empty body, invalid UUID, or past eventDate', async () => {
      const emptyBody = await request(app)
        .put(`/api/events/${futureEvent.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({});
      expect(emptyBody.status).toBe(400);
      expect(emptyBody.body.error.code).toBe('VALIDATION_ERROR');

      const invalidUuid = await request(app)
        .put('/api/events/not-a-uuid')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'Valid Name' });
      expect(invalidUuid.status).toBe(400);
      expect(invalidUuid.body.error.code).toBe('VALIDATION_ERROR');

      const pastUpdate = await request(app)
        .put(`/api/events/${futureEvent.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ eventDate: pastDate(2).toISOString() });
      expect(pastUpdate.status).toBe(400);
      expect(pastUpdate.body.error.code).toBe('PAST_EVENT_DATE');
    });
  });
});

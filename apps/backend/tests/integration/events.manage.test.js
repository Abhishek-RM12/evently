const request = require('supertest');
const bcrypt = require('bcryptjs');
const { app } = require('../../src/app');
const { prisma, disconnectDatabase } = require('../../src/config/prisma');
const { resetTestDatabase } = require('../helpers/dbTestHelper');

describe('PUT & DELETE /api/events/:id (TDD)', () => {
  let adminToken;
  let memberUser;
  let memberToken;
  let createdEvent;

  function futureIso(days = 7) {
    return new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
  }

  beforeEach(async () => {
    await resetTestDatabase();

    const adminHash = await bcrypt.hash('AdminPassword123', 4);
    await prisma.user.create({
      data: {
        name: 'Manage Admin',
        email: 'manage.admin@example.com',
        passwordHash: adminHash,
        role: 'ADMIN',
      },
    });
    const adminLogin = await request(app).post('/api/auth/login').send({
      email: 'manage.admin@example.com',
      password: 'AdminPassword123',
    });
    adminToken = adminLogin.body.data.token;

    const regMember = await request(app).post('/api/auth/register').send({
      name: 'Manage Member',
      email: 'manage.member@example.com',
      password: 'StrongPassword123',
    });
    memberUser = regMember.body.data.user;
    const memberLogin = await request(app).post('/api/auth/login').send({
      email: 'manage.member@example.com',
      password: 'StrongPassword123',
    });
    memberToken = memberLogin.body.data.token;

    const createRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'MNG-001',
        name: 'Original Event Title',
        description: 'Initial description',
        venue: 'Original Venue',
        category: 'Technology',
        eventDate: futureIso(10),
        ticketPrice: 50,
        totalSeats: 100,
      });
    createdEvent = createRes.body.data.event;
  });

  afterAll(async () => {
    await resetTestDatabase();
    await disconnectDatabase();
  });

  describe('PUT /api/events/:id', () => {
    it('allows ADMIN to update event fields and preserves booked seat delta', async () => {
      await prisma.event.update({
        where: { id: createdEvent.id },
        data: { availableSeats: 90 }, // simulate 10 booked seats
      });

      const response = await request(app)
        .put(`/api/events/${createdEvent.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Updated Event Title',
          venue: 'Updated Grand Hall',
          ticketPrice: 65.5,
          totalSeats: 120,
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.event).toMatchObject({
        id: createdEvent.id,
        eventCode: 'MNG-001',
        name: 'Updated Event Title',
        venue: 'Updated Grand Hall',
        ticketPrice: 65.5,
        totalSeats: 120,
        availableSeats: 110,
      });
    });

    it('rejects reducing totalSeats below already-booked seats or setting invalid values', async () => {
      await prisma.event.update({
        where: { id: createdEvent.id },
        data: { availableSeats: 80 }, // 20 seats booked
      });

      const tooFewSeats = await request(app)
        .put(`/api/events/${createdEvent.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ totalSeats: 15 });
      expect(tooFewSeats.status).toBe(400);

      const negPrice = await request(app)
        .put(`/api/events/${createdEvent.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ticketPrice: -5 });
      expect(negPrice.status).toBe(400);
    });

    it('rejects duplicate eventCode belonging to another event with 409', async () => {
      await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'MNG-002',
          name: 'Second Event',
          venue: 'Hall B',
          category: 'Music',
          eventDate: futureIso(12),
          ticketPrice: 30,
          totalSeats: 50,
        });

      const response = await request(app)
        .put(`/api/events/${createdEvent.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ eventCode: 'MNG-002' });

      expect(response.status).toBe(409);
      expect(response.body.error.code).toBe('EVENT_CODE_ALREADY_EXISTS');
    });

    it('returns 404 for non-existent event UUID and enforces ADMIN RBAC', async () => {
      const missingRes = await request(app)
        .put('/api/events/00000000-0000-4000-8000-000000000000')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'Missing' });
      expect(missingRes.status).toBe(404);
      expect(missingRes.body.error.code).toBe('EVENT_NOT_FOUND');

      const unauthRes = await request(app)
        .put(`/api/events/${createdEvent.id}`)
        .send({ name: 'Unauth' });
      expect(unauthRes.status).toBe(401);

      const memberRes = await request(app)
        .put(`/api/events/${createdEvent.id}`)
        .set('Authorization', `Bearer ${memberToken}`)
        .send({ name: 'Member' });
      expect(memberRes.status).toBe(403);
    });

    it('enforces AUD-L1 numeric boundaries on totalSeats during updates', async () => {
      for (const totalSeats of [0, 2147483648, 12.5, 'many']) {
        const res = await request(app)
          .put(`/api/events/${createdEvent.id}`)
          .set('Authorization', `Bearer ${adminToken}`)
          .send({ totalSeats });
        expect(res.status).toBe(400);
        expect(res.body.error.code).toBe('VALIDATION_ERROR');
      }

      const maxOk = await request(app)
        .put(`/api/events/${createdEvent.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ totalSeats: 2147483647 });
      expect(maxOk.status).toBe(200);
      expect(maxOk.body.data.event.totalSeats).toBe(2147483647);
    });
  });

  describe('DELETE /api/events/:id', () => {
    it('allows ADMIN to delete an event that has no bookings', async () => {
      const response = await request(app)
        .delete(`/api/events/${createdEvent.id}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);

      const deleted = await prisma.event.findUnique({
        where: { id: createdEvent.id },
      });
      expect(deleted).toBeNull();
    });

    it('prevents deleting an event when booking records exist (409 EVENT_HAS_BOOKINGS)', async () => {
      await prisma.booking.create({
        data: {
          userId: memberUser.id,
          eventId: createdEvent.id,
          quantity: 2,
          unitPriceSnapshot: '50.00',
          totalAmount: '100.00',
          status: 'CONFIRMED',
        },
      });

      const response = await request(app)
        .delete(`/api/events/${createdEvent.id}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(409);
      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('EVENT_HAS_BOOKINGS');

      const stillExists = await prisma.event.findUnique({
        where: { id: createdEvent.id },
      });
      expect(stillExists).not.toBeNull();
    });

    it('returns 404 for non-existent event ID and enforces ADMIN RBAC', async () => {
      const missingRes = await request(app)
        .delete('/api/events/00000000-0000-4000-8000-000000000000')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(missingRes.status).toBe(404);

      const unauthRes = await request(app).delete(`/api/events/${createdEvent.id}`);
      expect(unauthRes.status).toBe(401);

      const memberRes = await request(app)
        .delete(`/api/events/${createdEvent.id}`)
        .set('Authorization', `Bearer ${memberToken}`);
      expect(memberRes.status).toBe(403);
    });
  });
});

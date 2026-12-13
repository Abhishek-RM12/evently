const request = require('supertest');
const bcrypt = require('bcryptjs');
const { app } = require('../../src/app');
const { prisma, disconnectDatabase } = require('../../src/config/prisma');
const { resetTestDatabase } = require('../helpers/dbTestHelper');

describe('GET /api/events, /api/events/search & /api/events/:id (TDD)', () => {
  let adminUser;
  let upcomingEvents;

  function daysFromNow(days, hourUtc = 18) {
    const date = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
    date.setUTCHours(hourUtc, 0, 0, 0);
    return date;
  }

  beforeEach(async () => {
    await resetTestDatabase();

    const adminHash = await bcrypt.hash('AdminPassword123', 4);
    adminUser = await prisma.user.create({
      data: {
        name: 'Read Admin',
        email: 'read.admin@example.com',
        passwordHash: adminHash,
        role: 'ADMIN',
      },
    });

    const day5 = daysFromNow(5);
    const day10 = daysFromNow(10);
    const pastDay = daysFromNow(-3);

    await prisma.event.createMany({
      data: [
        {
          eventCode: 'EVT-PAST',
          name: 'Past Archive Concert',
          venue: 'Old Hall',
          category: 'Music',
          eventDate: pastDay,
          ticketPrice: '20.00',
          totalSeats: 100,
          availableSeats: 50,
          createdById: adminUser.id,
        },
        {
          eventCode: 'EVT-01',
          name: 'React Architecture Summit',
          venue: 'Bengaluru Tech Hub',
          category: 'Technology',
          eventDate: day5,
          ticketPrice: '75.00',
          totalSeats: 150,
          availableSeats: 120,
          createdById: adminUser.id,
        },
        {
          eventCode: 'EVT-02',
          name: 'Indie Acoustic Night',
          venue: 'Mumbai Amphitheater',
          category: 'Music',
          eventDate: day5,
          ticketPrice: '35.00',
          totalSeats: 80,
          availableSeats: 80,
          createdById: adminUser.id,
        },
        {
          eventCode: 'EVT-03',
          name: 'Design Systems Workshop',
          venue: 'Pune Studio',
          category: 'Design',
          eventDate: day10,
          ticketPrice: '120.00',
          totalSeats: 40,
          availableSeats: 15,
          createdById: adminUser.id,
        },
      ],
    });

    upcomingEvents = await prisma.event.findMany({
      where: { eventCode: { not: 'EVT-PAST' } },
      orderBy: [{ eventDate: 'asc' }, { id: 'asc' }],
    });
  });

  afterAll(async () => {
    await resetTestDatabase();
    await disconnectDatabase();
  });

  it('lists upcoming events publicly without authentication and excludes past events by default', async () => {
    const response = await request(app).get('/api/events');

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data.events).toHaveLength(3);
    expect(response.body.data.events.map((e) => e.eventCode)).not.toContain('EVT-PAST');
    expect(response.body.meta).toMatchObject({
      page: 1,
      limit: 10,
      total: 3,
      totalPages: 1,
    });
  });

  it('supports pagination and deterministic sorting', async () => {
    const page1 = await request(app).get('/api/events?page=1&limit=2');
    const page2 = await request(app).get('/api/events?page=2&limit=2');

    expect(page1.status).toBe(200);
    expect(page1.body.data.events).toHaveLength(2);
    expect(page1.body.meta).toMatchObject({
      page: 1,
      limit: 2,
      total: 3,
      totalPages: 2,
    });

    expect(page2.status).toBe(200);
    expect(page2.body.data.events).toHaveLength(1);
    expect(page1.body.data.events.map((e) => e.id)).not.toContain(
      page2.body.data.events[0].id
    );
  });

  it('supports public search across event name, venue, and category', async () => {
    const byName = await request(app).get('/api/events/search?q=architecture');
    expect(byName.status).toBe(200);
    expect(byName.body.data.events.map((e) => e.eventCode)).toEqual(['EVT-01']);

    const byVenue = await request(app).get('/api/events/search?q=mumbai');
    expect(byVenue.status).toBe(200);
    expect(byVenue.body.data.events.map((e) => e.eventCode)).toEqual(['EVT-02']);

    const byCategory = await request(app).get('/api/events/search?q=design');
    expect(byCategory.status).toBe(200);
    expect(byCategory.body.data.events.map((e) => e.eventCode)).toEqual(['EVT-03']);
  });

  it('supports filtering by category, date, price range, and sorting', async () => {
    const targetDay = daysFromNow(5).toISOString().slice(0, 10);

    const byCategoryAndPrice = await request(app).get(
      '/api/events/search?category=Music&minPrice=20&maxPrice=50'
    );
    expect(byCategoryAndPrice.status).toBe(200);
    expect(byCategoryAndPrice.body.data.events.map((e) => e.eventCode)).toEqual(['EVT-02']);

    const byDate = await request(app).get(`/api/events/search?date=${targetDay}`);
    expect(byDate.status).toBe(200);
    expect(byDate.body.data.events).toHaveLength(2);

    const sortedByPriceDesc = await request(app).get(
      '/api/events/search?sortBy=ticketPrice&sortOrder=desc'
    );
    expect(sortedByPriceDesc.status).toBe(200);
    expect(sortedByPriceDesc.body.data.events.map((e) => e.eventCode)).toEqual([
      'EVT-03',
      'EVT-01',
      'EVT-02',
    ]);
  });

  it('retrieves single event by UUID publicly and validates missing/invalid IDs', async () => {
    const target = upcomingEvents[0];
    const okRes = await request(app).get(`/api/events/${target.id}`);

    expect(okRes.status).toBe(200);
    expect(okRes.body.data.event.id).toBe(target.id);

    const notFoundRes = await request(app).get(
      '/api/events/00000000-0000-4000-8000-000000000000'
    );
    expect(notFoundRes.status).toBe(404);
    expect(notFoundRes.body.error.code).toBe('EVENT_NOT_FOUND');

    const badIdRes = await request(app).get('/api/events/not-a-uuid');
    expect(badIdRes.status).toBe(400);
    expect(badIdRes.body.error.code).toBe('VALIDATION_ERROR');
  });
});

const request = require('supertest');
const bcrypt = require('bcryptjs');
const { app } = require('../../src/app');
const { prisma, disconnectDatabase } = require('../../src/config/prisma');
const { resetTestDatabase } = require('../helpers/dbTestHelper');

describe('POST /api/auth/register (TDD)', () => {
  beforeEach(async () => {
    await resetTestDatabase();
  });

  afterAll(async () => {
    await resetTestDatabase();
    await disconnectDatabase();
  });

  it('registers a new user with MEMBER role, normalized email, hashed password, and safe response', async () => {
    const response = await request(app)
      .post('/api/auth/register')
      .send({
        name: '  Test User  ',
        email: '  Test.User@Example.COM  ',
        password: 'StrongPassword123',
      });

    expect(response.status).toBe(201);
    expect(response.body.success).toBe(true);
    expect(response.body.data.user).toMatchObject({
      name: 'Test User',
      email: 'test.user@example.com',
      role: 'MEMBER',
    });
    expect(response.body.data.user.id).toBeDefined();
    expect(response.body.data.user.password).toBeUndefined();
    expect(response.body.data.user.passwordHash).toBeUndefined();

    const storedUser = await prisma.user.findUnique({
      where: { email: 'test.user@example.com' },
    });
    expect(storedUser).not.toBeNull();
    expect(storedUser.passwordHash).not.toBe('StrongPassword123');
    expect(storedUser.passwordHash.startsWith('$2')).toBe(true);
    expect(await bcrypt.compare('StrongPassword123', storedUser.passwordHash)).toBe(true);
  });

  it('rejects missing required fields with 400 VALIDATION_ERROR', async () => {
    const response = await request(app)
      .post('/api/auth/register')
      .send({ email: 'only@example.com' });

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects invalid email format with 400 VALIDATION_ERROR', async () => {
    const response = await request(app)
      .post('/api/auth/register')
      .send({
        name: 'Test User',
        email: 'not-an-email',
        password: 'StrongPassword123',
      });

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects weak passwords with 400 VALIDATION_ERROR', async () => {
    const weakPasswords = ['short1A', 'alllowercase123', 'ALLUPPERCASE123', 'NoNumbersHere'];

    for (const weakPassword of weakPasswords) {
      const response = await request(app)
        .post('/api/auth/register')
        .send({
          name: 'Test User',
          email: 'weak@example.com',
          password: weakPassword,
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    }
  });

  it('rejects duplicate email registration including case variations with 409', async () => {
    await request(app)
      .post('/api/auth/register')
      .send({
        name: 'First User',
        email: 'duplicate@example.com',
        password: 'StrongPassword123',
      });

    const duplicateResponse = await request(app)
      .post('/api/auth/register')
      .send({
        name: 'Second User',
        email: '  DUPLICATE@EXAMPLE.COM ',
        password: 'StrongPassword123',
      });

    expect(duplicateResponse.status).toBe(409);
    expect(duplicateResponse.body.success).toBe(false);
    expect(duplicateResponse.body.error.code).toBe('EMAIL_ALREADY_EXISTS');
  });

  it('never allows self-assignment of ADMIN role through public registration', async () => {
    const response = await request(app)
      .post('/api/auth/register')
      .send({
        name: 'Attempt Admin',
        email: 'attempt.admin@example.com',
        password: 'StrongPassword123',
        role: 'ADMIN',
      });

    expect(response.status).toBe(201);
    expect(response.body.data.user.role).toBe('MEMBER');

    const storedUser = await prisma.user.findUnique({
      where: { email: 'attempt.admin@example.com' },
    });
    expect(storedUser.role).toBe('MEMBER');
  });
});

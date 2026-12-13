const request = require('supertest');
const jwt = require('jsonwebtoken');
const { app } = require('../../src/app');
const { disconnectDatabase } = require('../../src/config/prisma');
const { resetTestDatabase } = require('../helpers/dbTestHelper');

describe('POST /api/auth/login & JWT Verification (TDD)', () => {
  const userCredentials = {
    name: 'Login Tester',
    email: 'login.tester@example.com',
    password: 'StrongPassword123',
  };

  beforeEach(async () => {
    await resetTestDatabase();
    await request(app).post('/api/auth/register').send(userCredentials);
  });

  afterAll(async () => {
    await resetTestDatabase();
    await disconnectDatabase();
  });

  it('authenticates valid credentials, returns JWT with user id and role claims, and sets HttpOnly cookie', async () => {
    const response = await request(app).post('/api/auth/login').send({
      email: '  LOGIN.TESTER@EXAMPLE.COM ',
      password: userCredentials.password,
    });

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data.user).toMatchObject({
      name: userCredentials.name,
      email: userCredentials.email,
      role: 'MEMBER',
    });
    expect(response.body.data.user.passwordHash).toBeUndefined();
    expect(typeof response.body.data.token).toBe('string');
    expect(typeof response.body.data.csrfToken).toBe('string');

    const decoded = jwt.verify(response.body.data.token, process.env.JWT_SECRET);
    expect(decoded.sub).toBe(response.body.data.user.id);
    expect(decoded.role).toBe('MEMBER');
    expect(decoded.exp).toBeGreaterThan(decoded.iat);

    const setCookieHeader = response.headers['set-cookie'] || [];
    const accessCookie = setCookieHeader.find((c) => c.startsWith('access_token='));
    const csrfCookie = setCookieHeader.find((c) => c.startsWith('csrf_token='));
    expect(accessCookie).toBeDefined();
    expect(accessCookie).toMatch(/HttpOnly/i);
    expect(accessCookie).toMatch(/SameSite=Lax/i);
    expect(csrfCookie).toBeDefined();
  });

  it('rejects incorrect password with 401 and a generic failure message', async () => {
    const response = await request(app).post('/api/auth/login').send({
      email: userCredentials.email,
      password: 'WrongPassword999',
    });

    expect(response.status).toBe(401);
    expect(response.body.success).toBe(false);
    expect(response.body.error.code).toBe('INVALID_CREDENTIALS');
    expect(response.body.error.message).toBe('Invalid email or password.');
  });

  it('rejects unknown email with the exact same 401 generic failure message', async () => {
    const response = await request(app).post('/api/auth/login').send({
      email: 'unknown@example.com',
      password: userCredentials.password,
    });

    expect(response.status).toBe(401);
    expect(response.body.success).toBe(false);
    expect(response.body.error.code).toBe('INVALID_CREDENTIALS');
    expect(response.body.error.message).toBe('Invalid email or password.');
  });

  it('rejects missing login credentials with 400 VALIDATION_ERROR', async () => {
    const response = await request(app).post('/api/auth/login').send({
      email: userCredentials.email,
    });

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects expired JWT tokens in verifyAuthToken', () => {
    const { verifyAuthToken } = require('../../src/utils/jwt');
    const expiredToken = jwt.sign(
      { sub: 'some-user-id', role: 'MEMBER' },
      process.env.JWT_SECRET,
      { algorithm: 'HS256', expiresIn: -10 }
    );

    expect(() => verifyAuthToken(expiredToken)).toThrow();
  });
});

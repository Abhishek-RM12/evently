const express = require('express');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const { app } = require('../../src/app');
const { prisma, disconnectDatabase } = require('../../src/config/prisma');
const { resetTestDatabase } = require('../helpers/dbTestHelper');

describe('JWT Authentication & RBAC Middlewares (TDD)', () => {
  let memberUser;
  let memberToken;
  let adminUser;
  let adminToken;

  function buildProtectedTestApp() {
    const { authenticate } = require('../../src/middlewares/authenticate');
    const { authorizeRoles } = require('../../src/middlewares/authorizeRoles');
    const { errorHandler } = require('../../src/middlewares/errorHandler');

    const testApp = express();
    testApp.use(express.json());

    testApp.get('/protected', authenticate, (req, res) => {
      res.status(200).json({ success: true, data: { user: req.user } });
    });

    testApp.post('/protected-mutation', authenticate, (req, res) => {
      res.status(200).json({ success: true, data: { user: req.user } });
    });

    testApp.get('/admin-only', authenticate, authorizeRoles('ADMIN'), (req, res) => {
      res.status(200).json({ success: true, data: { role: req.user.role } });
    });

    testApp.get('/unauth-role-check', authorizeRoles('ADMIN'), (_req, res) => {
      res.status(200).json({ ok: true });
    });

    testApp.get(
      '/invalid-role-check',
      (req, _res, next) => {
        req.user = { id: 'fake', role: 'GUEST' };
        next();
      },
      authorizeRoles('ADMIN', 'MEMBER'),
      (_req, res) => {
        res.status(200).json({ ok: true });
      }
    );

    testApp.get(
      '/missing-role-check',
      (req, _res, next) => {
        req.user = { id: 'fake' };
        next();
      },
      authorizeRoles('MEMBER'),
      (_req, res) => {
        res.status(200).json({ ok: true });
      }
    );

    testApp.use(errorHandler);
    return testApp;
  }

  beforeEach(async () => {
    await resetTestDatabase();

    await request(app).post('/api/auth/register').send({
      name: 'Member User',
      email: 'member@example.com',
      password: 'StrongPassword123',
    });

    const memberLogin = await request(app).post('/api/auth/login').send({
      email: 'member@example.com',
      password: 'StrongPassword123',
    });
    memberUser = memberLogin.body.data.user;
    memberToken = memberLogin.body.data.token;

    const adminHash = await bcrypt.hash('AdminPassword123', 4);
    adminUser = await prisma.user.create({
      data: {
        name: 'Admin User',
        email: 'admin@example.com',
        passwordHash: adminHash,
        role: 'ADMIN',
      },
    });

    const adminLogin = await request(app).post('/api/auth/login').send({
      email: 'admin@example.com',
      password: 'AdminPassword123',
    });
    adminToken = adminLogin.body.data.token;
  });

  afterAll(async () => {
    await resetTestDatabase();
    await disconnectDatabase();
  });

  describe('authenticate middleware', () => {
    it('rejects requests with no token (401)', async () => {
      const testApp = buildProtectedTestApp();
      const response = await request(testApp).get('/protected');

      expect(response.status).toBe(401);
      expect(response.body.success).toBe(false);
    });

    it('rejects malformed or invalid-signature Bearer tokens (401)', async () => {
      const testApp = buildProtectedTestApp();
      const tampered = jwt.sign(
        { sub: memberUser.id, role: 'MEMBER' },
        'wrong_secret_at_least_32_characters_long',
        { algorithm: 'HS256', expiresIn: '1h' }
      );

      const resInvalid = await request(testApp)
        .get('/protected')
        .set('Authorization', 'Bearer not-a-jwt');
      expect(resInvalid.status).toBe(401);

      const resTampered = await request(testApp)
        .get('/protected')
        .set('Authorization', `Bearer ${tampered}`);
      expect(resTampered.status).toBe(401);
    });

    it('rejects expired JWT tokens (401)', async () => {
      const testApp = buildProtectedTestApp();
      const expiredToken = jwt.sign(
        { sub: memberUser.id, role: 'MEMBER' },
        process.env.JWT_SECRET,
        {
          algorithm: 'HS256',
          issuer: process.env.JWT_ISSUER || 'incubyte-event-booking-api',
          audience: process.env.JWT_AUDIENCE || 'incubyte-event-booking-web',
          expiresIn: -5,
        }
      );

      const response = await request(testApp)
        .get('/protected')
        .set('Authorization', `Bearer ${expiredToken}`);

      expect(response.status).toBe(401);
      expect(response.body.error.code).toBe('TOKEN_EXPIRED');
    });

    it('rejects valid JWT tokens when the user was deleted from MySQL (401)', async () => {
      const testApp = buildProtectedTestApp();
      await prisma.user.delete({ where: { id: memberUser.id } });

      const response = await request(testApp)
        .get('/protected')
        .set('Authorization', `Bearer ${memberToken}`);

      expect(response.status).toBe(401);
      expect(response.body.success).toBe(false);
    });

    it('attaches safe authenticated user without passwordHash for valid Bearer tokens', async () => {
      const testApp = buildProtectedTestApp();
      const response = await request(testApp)
        .get('/protected')
        .set('Authorization', `Bearer ${memberToken}`);

      expect(response.status).toBe(200);
      expect(response.body.data.user).toMatchObject({
        id: memberUser.id,
        email: 'member@example.com',
        role: 'MEMBER',
      });
      expect(response.body.data.user.passwordHash).toBeUndefined();
    });

    it('supports HttpOnly cookie session on GET /api/auth/me and enforces CSRF on cookie mutations', async () => {
      const loginRes = await request(app).post('/api/auth/login').send({
        email: 'member@example.com',
        password: 'StrongPassword123',
      });
      const cookies = loginRes.headers['set-cookie'];
      const csrfToken = loginRes.body.data.csrfToken;

      const meRes = await request(app).get('/api/auth/me').set('Cookie', cookies);
      expect(meRes.status).toBe(200);
      expect(meRes.body.data.user.email).toBe('member@example.com');

      const testApp = buildProtectedTestApp();
      const missingCsrf = await request(testApp)
        .post('/protected-mutation')
        .set('Cookie', cookies);
      expect(missingCsrf.status).toBe(403);
      expect(missingCsrf.body.error.code).toBe('CSRF_TOKEN_INVALID');

      const withCsrf = await request(testApp)
        .post('/protected-mutation')
        .set('Cookie', cookies)
        .set('X-CSRF-Token', csrfToken);
      expect(withCsrf.status).toBe(200);

      const logoutNoCsrf = await request(app)
        .post('/api/auth/logout')
        .set('Cookie', cookies);
      expect(logoutNoCsrf.status).toBe(403);

      const logoutRes = await request(app)
        .post('/api/auth/logout')
        .set('Cookie', cookies)
        .set('X-CSRF-Token', csrfToken);
      expect(logoutRes.status).toBe(200);
      expect(logoutRes.headers['set-cookie']).toBeDefined();
    });

    it('rejects non-Bearer Authorization headers with 401', async () => {
      const testApp = buildProtectedTestApp();
      const response = await request(testApp)
        .get('/protected')
        .set('Authorization', 'Basic dXNlcjpwYXNz');

      expect(response.status).toBe(401);
      expect(response.body.error.code).toBe('INVALID_TOKEN');
    });
  });

  describe('authorizeRoles middleware (RBAC)', () => {
    it('allows ADMIN user to access admin-only routes', async () => {
      const testApp = buildProtectedTestApp();
      const response = await request(testApp)
        .get('/admin-only')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
      expect(response.body.data.role).toBe('ADMIN');
    });

    it('denies MEMBER user from admin-only routes with 403', async () => {
      const testApp = buildProtectedTestApp();
      const response = await request(testApp)
        .get('/admin-only')
        .set('Authorization', `Bearer ${memberToken}`);

      expect(response.status).toBe(403);
      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('FORBIDDEN');
    });

    it('returns 401 when unauthenticated request reaches RBAC check', async () => {
      const testApp = buildProtectedTestApp();
      const response = await request(testApp).get('/unauth-role-check');

      expect(response.status).toBe(401);
    });

    it('returns 403 when user has missing or invalid role', async () => {
      const testApp = buildProtectedTestApp();

      const invalidRoleRes = await request(testApp).get('/invalid-role-check');
      expect(invalidRoleRes.status).toBe(403);

      const missingRoleRes = await request(testApp).get('/missing-role-check');
      expect(missingRoleRes.status).toBe(403);
    });
  });
});

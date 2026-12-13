const request = require('supertest');
const bcrypt = require('bcryptjs');
const { app } = require('../../src/app');
const { prisma, disconnectDatabase } = require('../../src/config/prisma');
const { resetTestDatabase } = require('../helpers/dbTestHelper');

describe('Phase 1.2 Authentication Security Hardening (TDD)', () => {
  beforeEach(async () => {
    await resetTestDatabase();
  });

  afterAll(async () => {
    delete process.env.ENABLE_AUTH_RATE_LIMIT_IN_TEST;
    await resetTestDatabase();
    await disconnectDatabase();
  });

  describe('CORS origin enforcement', () => {
    it('rejects requests from disallowed origins with 403 CORS_FORBIDDEN', async () => {
      const response = await request(app)
        .get('/health')
        .set('Origin', 'https://malicious.example.com');

      expect(response.status).toBe(403);
      expect(response.body.error.code).toBe('CORS_FORBIDDEN');
    });

    it('allows configured frontend origin with credentials header', async () => {
      const response = await request(app)
        .options('/api/auth/login')
        .set('Origin', 'http://localhost:5173')
        .set('Access-Control-Request-Method', 'POST');

      expect(response.status).toBe(204);
      expect(response.headers['access-control-allow-origin']).toBe('http://localhost:5173');
      expect(response.headers['access-control-allow-credentials']).toBe('true');
    });
  });

  describe('Browser cookie vs Bearer token separation on login', () => {
    beforeEach(async () => {
      await request(app).post('/api/auth/register').send({
        name: 'Browser User',
        email: 'browser.user@example.com',
        password: 'StrongPassword123',
      });
    });

    it('omits raw JWT from JSON body when X-Auth-Transport: cookie or browser Origin is used', async () => {
      const response = await request(app)
        .post('/api/auth/login')
        .set('Origin', 'http://localhost:5173')
        .set('X-Auth-Transport', 'cookie')
        .send({
          email: 'browser.user@example.com',
          password: 'StrongPassword123',
        });

      expect(response.status).toBe(200);
      expect(response.body.data.user.email).toBe('browser.user@example.com');
      expect(response.body.data.token).toBeUndefined();
      expect(typeof response.body.data.csrfToken).toBe('string');

      const cookies = response.headers['set-cookie'] || [];
      expect(cookies.some((c) => c.startsWith('access_token=') && /HttpOnly/i.test(c))).toBe(true);
    });
  });

  describe('Logout and CSRF tampering protection', () => {
    it('rejects non-empty mismatched CSRF token on cookie-authenticated logout and protected routes', async () => {
      await request(app).post('/api/auth/register').send({
        name: 'Csrf User',
        email: 'csrf.user@example.com',
        password: 'StrongPassword123',
      });

      const loginRes = await request(app).post('/api/auth/login').send({
        email: 'csrf.user@example.com',
        password: 'StrongPassword123',
      });
      const cookies = loginRes.headers['set-cookie'];

      const tamperedLogout = await request(app)
        .post('/api/auth/logout')
        .set('Cookie', cookies)
        .set('X-CSRF-Token', 'tampered-non-empty-csrf-token-value');

      expect(tamperedLogout.status).toBe(403);
      expect(tamperedLogout.body.error.code).toBe('CSRF_TOKEN_INVALID');
    });

    it('rejects malformed non-Bearer Authorization headers on logout when access cookie is present', async () => {
      await request(app).post('/api/auth/register').send({
        name: 'Malformed Auth User',
        email: 'malformed.logout@example.com',
        password: 'StrongPassword123',
      });

      const loginRes = await request(app).post('/api/auth/login').send({
        email: 'malformed.logout@example.com',
        password: 'StrongPassword123',
      });
      const cookies = loginRes.headers['set-cookie'];

      const response = await request(app)
        .post('/api/auth/logout')
        .set('Cookie', cookies)
        .set('Authorization', 'Basic ZmFrZTp0b2tlbg==');

      expect(response.status).toBe(401);
      expect(response.body.error.code).toBe('INVALID_TOKEN');
    });
  });

  describe('Dedicated authentication rate limiting', () => {
    it('enforces 429 RATE_LIMIT_EXCEEDED after 10 login attempts and 10 register attempts', async () => {
      process.env.ENABLE_AUTH_RATE_LIMIT_IN_TEST = 'true';

      try {
        for (let i = 0; i < 10; i += 1) {
          const res = await request(app)
            .post('/api/auth/login')
            .send({
              email: 'ratelimit@example.com',
              password: 'WrongPassword123',
            });
          expect(res.status).toBe(401);
        }

        const blockedLogin = await request(app)
          .post('/api/auth/login')
          .send({
            email: 'ratelimit@example.com',
            password: 'WrongPassword123',
          });
        expect(blockedLogin.status).toBe(429);
        expect(blockedLogin.body.error.code).toBe('RATE_LIMIT_EXCEEDED');

        for (let i = 0; i < 10; i += 1) {
          const res = await request(app)
            .post('/api/auth/register')
            .send({
              name: 'Rate Limit',
              email: 'invalid-email',
              password: 'weak',
            });
          expect(res.status).toBe(400);
        }

        const blockedRegister = await request(app)
          .post('/api/auth/register')
          .send({
            name: 'Rate Limit',
            email: 'valid.after.limit@example.com',
            password: 'StrongPassword123',
          });
        expect(blockedRegister.status).toBe(429);
        expect(blockedRegister.body.error.code).toBe('RATE_LIMIT_EXCEEDED');
      } finally {
        delete process.env.ENABLE_AUTH_RATE_LIMIT_IN_TEST;
      }
    });
  });

  describe('Admin seed script production guard and idempotency', () => {
    it('refuses execution in NODE_ENV=production unless ALLOW_ADMIN_SEED=true', async () => {
      const { runSeedAdmin } = require('../../src/scripts/seedAdmin');

      await expect(
        runSeedAdmin({
          runtimeEnv: {
            NODE_ENV: 'production',
            ADMIN_NAME: 'Prod Admin',
            ADMIN_EMAIL: 'prod.admin@example.com',
            ADMIN_PASSWORD: 'StrongPassword123',
          },
          skipConnect: true,
        })
      ).rejects.toThrow(/ALLOW_ADMIN_SEED=true/);
    });

    it('succeeds in NODE_ENV=production when ALLOW_ADMIN_SEED=true and stays idempotent on repeat', async () => {
      const { runSeedAdmin } = require('../../src/scripts/seedAdmin');

      const seedEnv = {
        NODE_ENV: 'production',
        ALLOW_ADMIN_SEED: 'true',
        ADMIN_NAME: 'Prod Admin',
        ADMIN_EMAIL: 'prod.admin@example.com',
        ADMIN_PASSWORD: 'StrongPassword123',
      };

      await runSeedAdmin({ runtimeEnv: seedEnv, skipConnect: true });
      await runSeedAdmin({ runtimeEnv: seedEnv, skipConnect: true });

      const admins = await prisma.user.findMany({
        where: { email: 'prod.admin@example.com' },
      });
      expect(admins).toHaveLength(1);
      expect(admins[0].role).toBe('ADMIN');
      expect(await bcrypt.compare('StrongPassword123', admins[0].passwordHash)).toBe(true);
    });

    it('never promotes an existing MEMBER account to ADMIN', async () => {
      const { runSeedAdmin } = require('../../src/scripts/seedAdmin');

      await request(app).post('/api/auth/register').send({
        name: 'Existing Member',
        email: 'member.seed@example.com',
        password: 'StrongPassword123',
      });

      await expect(
        runSeedAdmin({
          runtimeEnv: {
            NODE_ENV: 'test',
            ADMIN_NAME: 'Should Fail',
            ADMIN_EMAIL: 'member.seed@example.com',
            ADMIN_PASSWORD: 'StrongPassword123',
          },
          skipConnect: true,
        })
      ).rejects.toThrow(/already exists with role MEMBER/);

      const member = await prisma.user.findUnique({
        where: { email: 'member.seed@example.com' },
      });
      expect(member.role).toBe('MEMBER');
    });
  });
});

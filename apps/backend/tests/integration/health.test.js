const express = require('express');
const request = require('supertest');
const { z } = require('zod');

jest.mock('../../src/config/prisma', () => ({
  prisma: {},
  checkDatabaseHealth: jest.fn(),
  connectDatabaseWithRetry: jest.fn(),
  disconnectDatabase: jest.fn(),
}));

const { checkDatabaseHealth } = require('../../src/config/prisma');
const { app } = require('../../src/app');
const { validateRequest } = require('../../src/middlewares/validate');
const { errorHandler } = require('../../src/middlewares/errorHandler');

describe('Backend Infrastructure & Middleware', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('GET /health', () => {
    it('returns 200 and connected database status when MySQL check succeeds', async () => {
      checkDatabaseHealth.mockResolvedValueOnce({ status: 'connected' });

      const response = await request(app).get('/health');

      expect(response.status).toBe(200);
      expect(response.headers['x-request-id']).toBeDefined();
      expect(response.body).toMatchObject({
        success: true,
        data: {
          status: 'ok',
          service: 'incubyte-event-booking-api',
          database: 'connected',
        },
      });
      expect(typeof response.body.data.timestamp).toBe('string');
    });

    it('returns 503 and degraded status when MySQL check fails', async () => {
      checkDatabaseHealth.mockResolvedValueOnce({
        status: 'disconnected',
        error: 'ECONNREFUSED',
      });

      const response = await request(app).get('/health');

      expect(response.status).toBe(503);
      expect(response.body).toMatchObject({
        success: true,
        data: {
          status: 'degraded',
          database: 'disconnected',
        },
      });
    });
  });

  describe('Centralized Error & Not Found Handling', () => {
    it('returns 404 with structured error response for unknown routes', async () => {
      const response = await request(app).get('/api/unknown-endpoint');

      expect(response.status).toBe(404);
      expect(response.body).toEqual({
        success: false,
        error: {
          code: 'ROUTE_NOT_FOUND',
          message: 'Route not found: GET /api/unknown-endpoint',
        },
      });
    });

    it('returns 400 INVALID_JSON when request body contains malformed JSON', async () => {
      const response = await request(app)
        .post('/api/auth/login')
        .set('Content-Type', 'application/json')
        .send('{"email": invalid}');

      expect(response.status).toBe(400);
      expect(response.body).toEqual({
        success: false,
        error: {
          code: 'INVALID_JSON',
          message: 'Malformed JSON request payload.',
        },
      });
    });
  });

  describe('Zod Validation Middleware', () => {
    it('returns 400 VALIDATION_ERROR with field details for invalid payloads', async () => {
      const testApp = express();
      testApp.use(express.json());
      testApp.post(
        '/validate-sample',
        validateRequest({
          body: z.object({
            quantity: z.number().int().min(1),
          }),
        }),
        (req, res) => res.status(200).json({ ok: true, quantity: req.body.quantity })
      );
      testApp.use(errorHandler);

      const badResponse = await request(testApp)
        .post('/validate-sample')
        .send({ quantity: 0 });

      expect(badResponse.status).toBe(400);
      expect(badResponse.body.success).toBe(false);
      expect(badResponse.body.error.code).toBe('VALIDATION_ERROR');
      expect(badResponse.body.error.details).toEqual([
        expect.objectContaining({ path: 'quantity' }),
      ]);

      const goodResponse = await request(testApp)
        .post('/validate-sample')
        .send({ quantity: 2 });

      expect(goodResponse.status).toBe(200);
      expect(goodResponse.body).toEqual({ ok: true, quantity: 2 });
    });
  });
});

const jwt = require('jsonwebtoken');
const {
  signAuthToken,
  verifyAuthToken,
  parseDurationToMs,
} = require('../../src/utils/jwt');

describe('JWT Utilities & Duration Parsing (TDD)', () => {
  describe('parseDurationToMs', () => {
    it('parses valid s, m, h, d, w strings and numeric seconds accurately', () => {
      expect(parseDurationToMs('30s')).toBe(30 * 1000);
      expect(parseDurationToMs('15m')).toBe(15 * 60 * 1000);
      expect(parseDurationToMs('2h')).toBe(2 * 60 * 60 * 1000);
      expect(parseDurationToMs('7d')).toBe(7 * 24 * 60 * 60 * 1000);
      expect(parseDurationToMs('1w')).toBe(7 * 24 * 60 * 60 * 1000);
      expect(parseDurationToMs('3600')).toBe(3600 * 1000);
      expect(parseDurationToMs(120)).toBe(120 * 1000);
    });

    it('throws on invalid, zero, negative, or unsupported duration values instead of defaulting to 24h', () => {
      const invalidValues = ['', 'invalid', '0d', '-5h', '1y', '2 days', null, undefined, 0, -10];
      for (const value of invalidValues) {
        expect(() => parseDurationToMs(value)).toThrow();
      }
    });
  });

  describe('issuer and audience claim enforcement', () => {
    it('includes configured issuer and audience claims when signing and validates them on verify', () => {
      const token = signAuthToken({ userId: 'user-123', role: 'MEMBER' });
      const decoded = verifyAuthToken(token);

      expect(decoded.sub).toBe('user-123');
      expect(decoded.role).toBe('MEMBER');
      expect(decoded.iss).toBe(process.env.JWT_ISSUER || 'incubyte-event-booking-api');
      expect(decoded.aud).toBe(process.env.JWT_AUDIENCE || 'incubyte-event-booking-web');
    });

    it('rejects tokens with incorrect or missing issuer or audience', () => {
      const expectedIssuer = process.env.JWT_ISSUER || 'incubyte-event-booking-api';
      const expectedAudience = process.env.JWT_AUDIENCE || 'incubyte-event-booking-web';

      const wrongIssuer = jwt.sign(
        { sub: 'user-123', role: 'MEMBER' },
        process.env.JWT_SECRET,
        { algorithm: 'HS256', issuer: 'wrong-issuer', audience: expectedAudience, expiresIn: '1h' }
      );
      expect(() => verifyAuthToken(wrongIssuer)).toThrow();

      const wrongAudience = jwt.sign(
        { sub: 'user-123', role: 'MEMBER' },
        process.env.JWT_SECRET,
        { algorithm: 'HS256', issuer: expectedIssuer, audience: 'wrong-audience', expiresIn: '1h' }
      );
      expect(() => verifyAuthToken(wrongAudience)).toThrow();

      const missingIssAndAud = jwt.sign(
        { sub: 'user-123', role: 'MEMBER' },
        process.env.JWT_SECRET,
        { algorithm: 'HS256', expiresIn: '1h' }
      );
      expect(() => verifyAuthToken(missingIssAndAud)).toThrow();
    });
  });
});

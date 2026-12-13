const { assertSafeTestDatabaseUrl } = require('../../src/config/testDatabaseGuard');

describe('Test Database Isolation Guard', () => {
  it('accepts a valid MySQL URL targeting event_booking_test', () => {
    expect(() =>
      assertSafeTestDatabaseUrl(
        'mysql://event_app:secret@localhost:3307/event_booking_test'
      )
    ).not.toThrow();
  });

  it('rejects a URL targeting event_booking_dev without exposing credentials', () => {
    const devUrl =
      'mysql://event_app:super_secret_pw@localhost:3307/event_booking_dev';

    let caughtError;
    try {
      assertSafeTestDatabaseUrl(devUrl);
    } catch (error) {
      caughtError = error;
    }

    expect(caughtError).toBeInstanceOf(Error);
    expect(caughtError.message).toMatch(/event_booking_test/);
    expect(caughtError.message).toMatch(/event_booking_dev/);
    expect(caughtError.message).not.toContain('super_secret_pw');
  });

  it('rejects any database other than event_booking_test', () => {
    expect(() =>
      assertSafeTestDatabaseUrl('mysql://user:pass@localhost:3307/other_db')
    ).toThrow(/event_booking_test/);
  });

  it('rejects missing or malformed DATABASE_URL values', () => {
    expect(() => assertSafeTestDatabaseUrl('')).toThrow(/DATABASE_URL/);
    expect(() => assertSafeTestDatabaseUrl('not-a-valid-url')).toThrow(/DATABASE_URL/);
  });
});

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { EnvValidationError, parseEnv } from '../src/config/env.ts';

const VALID_SECRET = 'a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6q7r8';
const VALID_BASE_ENV: Record<string, string> = {
  NODE_ENV: 'development',
  PORT: '4000',
  DATABASE_URL: 'postgresql://xiangqi_dev:xiangqi_dev_password@127.0.0.1:5432/xiangqi_social_dev?schema=public',
  CORS_ORIGIN: 'http://localhost:5173',
  JWT_ACCESS_SECRET: VALID_SECRET,
  COOKIE_SECURE: 'false',
  COOKIE_SAME_SITE: 'lax',
};

describe('AC-M3A-06: Zod startup environment validation', () => {
  it('parses a valid development configuration', () => {
    const env = parseEnv(VALID_BASE_ENV);
    assert.equal(env.nodeEnv, 'development');
    assert.equal(env.port, 4000);
    assert.deepEqual(env.corsOrigins, ['http://localhost:5173']);
    assert.equal(env.cookieSecure, false);
    assert.equal(env.cookieSameSite, 'lax');
    assert.equal(env.jwtAccessExpiresInSeconds, 900);
    assert.equal(env.refreshTokenTtlDays, 7);
    assert.equal(env.rateLimitAuthMax, 20);
  });

  it('parses multiple comma-separated CORS origins and valid production settings', () => {
    const env = parseEnv({
      ...VALID_BASE_ENV,
      NODE_ENV: 'production',
      CORS_ORIGIN: 'https://xiangqi.example.com, https://www.xiangqi.example.com',
      COOKIE_SECURE: 'true',
      COOKIE_SAME_SITE: 'none',
    });
    assert.equal(env.nodeEnv, 'production');
    assert.deepEqual(env.corsOrigins, [
      'https://xiangqi.example.com',
      'https://www.xiangqi.example.com',
    ]);
    assert.equal(env.cookieSecure, true);
    assert.equal(env.cookieSameSite, 'none');
  });

  it('fails fast when DATABASE_URL or JWT_ACCESS_SECRET is missing', () => {
    const missingDb = { ...VALID_BASE_ENV };
    delete missingDb.DATABASE_URL;
    assert.throws(
      () => parseEnv(missingDb),
      (err: unknown) => err instanceof EnvValidationError && err.message.includes('DATABASE_URL')
    );

    const missingJwt = { ...VALID_BASE_ENV };
    delete missingJwt.JWT_ACCESS_SECRET;
    assert.throws(
      () => parseEnv(missingJwt),
      (err: unknown) => err instanceof EnvValidationError && err.message.includes('JWT_ACCESS_SECRET')
    );
  });

  it('rejects weak or placeholder JWT_ACCESS_SECRET without leaking raw secret values', () => {
    const shortSecret = 'short-super-secret-value';
    assert.throws(
      () => parseEnv({ ...VALID_BASE_ENV, JWT_ACCESS_SECRET: shortSecret }),
      (err: unknown) =>
        err instanceof EnvValidationError &&
        err.message.includes('JWT_ACCESS_SECRET') &&
        !err.message.includes(shortSecret)
    );

    const placeholderSecret = '<replace-with-at-least-32-character-random-secret>';
    assert.throws(
      () => parseEnv({ ...VALID_BASE_ENV, JWT_ACCESS_SECRET: placeholderSecret }),
      (err: unknown) =>
        err instanceof EnvValidationError &&
        err.message.includes('JWT_ACCESS_SECRET') &&
        !err.message.includes(placeholderSecret)
    );
  });

  it('rejects wildcard CORS_ORIGIN', () => {
    assert.throws(
      () => parseEnv({ ...VALID_BASE_ENV, CORS_ORIGIN: '*' }),
      (err: unknown) => err instanceof EnvValidationError && err.message.includes('CORS_ORIGIN')
    );
  });

  it('rejects COOKIE_SECURE=false in production and when COOKIE_SAME_SITE=none', () => {
    assert.throws(
      () =>
        parseEnv({
          ...VALID_BASE_ENV,
          NODE_ENV: 'production',
          COOKIE_SECURE: 'false',
        }),
      (err: unknown) => err instanceof EnvValidationError && err.message.includes('COOKIE_SECURE')
    );

    assert.throws(
      () =>
        parseEnv({
          ...VALID_BASE_ENV,
          NODE_ENV: 'development',
          COOKIE_SAME_SITE: 'none',
          COOKIE_SECURE: 'false',
        }),
      (err: unknown) => err instanceof EnvValidationError && err.message.includes('COOKIE_SECURE')
    );
  });

  it('never leaks raw DATABASE_URL password when validation fails', () => {
    const badDbUrl = 'mysql://admin:TOP_SECRET_DB_PASS@127.0.0.1:3306/db';
    assert.throws(
      () => parseEnv({ ...VALID_BASE_ENV, DATABASE_URL: badDbUrl }),
      (err: unknown) =>
        err instanceof EnvValidationError &&
        err.message.includes('DATABASE_URL') &&
        !err.message.includes('TOP_SECRET_DB_PASS')
    );
  });

  it('rejects zero or overly long JWT_ACCESS_EXPIRES_IN values', () => {
    assert.throws(
      () => parseEnv({ ...VALID_BASE_ENV, JWT_ACCESS_EXPIRES_IN: '0m' }),
      (err: unknown) =>
        err instanceof EnvValidationError && err.message.includes('JWT_ACCESS_EXPIRES_IN')
    );
    assert.throws(
      () => parseEnv({ ...VALID_BASE_ENV, JWT_ACCESS_EXPIRES_IN: '7d' }),
      (err: unknown) =>
        err instanceof EnvValidationError && err.message.includes('JWT_ACCESS_EXPIRES_IN')
    );
  });
});

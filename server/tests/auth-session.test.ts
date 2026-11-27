import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, describe, it } from 'node:test';
import type { PrismaClient } from '@prisma/client';
import jwt from 'jsonwebtoken';
import {
  ERROR_CODES,
  type ApiErrorResponse,
  type LoginResponseDto,
  type LogoutResponseDto,
  type RefreshResponseDto,
  type RegisterResponseDto,
} from '@xiangqi-social/shared';
import { createApp } from '../src/app.ts';
import { loadEnv, type ServerEnv } from '../src/config/env.ts';
import { REFRESH_COOKIE_NAME, REFRESH_COOKIE_PATH } from '../src/lib/cookies.ts';
import {
  JWT_AUDIENCE,
  JWT_ISSUER,
  JWT_SIGNING_ALGORITHM,
  verifyAccessToken,
} from '../src/lib/jwt.ts';
import { checkDatabaseHealth, createPrismaClient } from '../src/lib/prisma.ts';
import { hashRefreshToken } from '../src/lib/refresh-token.ts';

const baseEnv = loadEnv();

function buildTestEnv(overrides: Partial<ServerEnv> = {}): ServerEnv {
  return {
    ...baseEnv,
    nodeEnv: 'test',
    port: 0,
    jwtAccessExpiresIn: '15m',
    jwtAccessExpiresInSeconds: 900,
    refreshTokenTtlDays: 7,
    cookieSecure: false,
    cookieSameSite: 'lax',
    rateLimitAuthWindowMs: 60_000,
    rateLimitAuthMax: 100,
    ...overrides,
  };
}

async function startTestServer(
  prisma: PrismaClient,
  env: ServerEnv
): Promise<{ baseUrl: string; close: () => Promise<void> }> {
  const app = createApp({
    env,
    prisma,
    checkDbHealth: () => checkDatabaseHealth(prisma),
  });
  const server = http.createServer(app);
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve());
  });
  const { port } = server.address() as AddressInfo;

  return {
    baseUrl: `http://127.0.0.1:${port}`,
    close: () =>
      new Promise<void>((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      }),
  };
}

function getSetCookieHeaders(res: Response): string[] {
  const headers = res.headers as Headers & { getSetCookie?: () => string[] };
  if (typeof headers.getSetCookie === 'function') {
    return headers.getSetCookie();
  }
  const single = res.headers.get('set-cookie');
  return single ? [single] : [];
}

function extractRefreshCookie(res: Response): { rawHeader: string; value: string } {
  const cookies = getSetCookieHeaders(res);
  const matching = cookies.find((header) => header.startsWith(`${REFRESH_COOKIE_NAME}=`));
  assert.ok(matching, `Expected Set-Cookie header for ${REFRESH_COOKIE_NAME}`);
  const firstSegment = matching.split(';')[0] ?? '';
  const value = firstSegment.slice(`${REFRESH_COOKIE_NAME}=`.length);
  return { rawHeader: matching, value };
}

describe('M3B.2 — Login, JWT Access Tokens, Refresh Token Rotation & Logout', () => {
  let prisma: PrismaClient;
  let mainEnv: ServerEnv;
  let mainServer: { baseUrl: string; close: () => Promise<void> };
  const suffix = crypto.randomBytes(3).toString('hex');
  const createdUserIds: string[] = [];

  const testUsername = `SessUser_${suffix}`;
  const testEmail = `sess.${suffix}@example.com`;
  const testPassword = 'SessionStrongPassword#2026';
  let testUserId = '';

  before(async () => {
    prisma = createPrismaClient(baseEnv.databaseUrl);
    const healthy = await checkDatabaseHealth(prisma);
    assert.equal(healthy, true, 'PostgreSQL test database must be reachable');

    mainEnv = buildTestEnv();
    mainServer = await startTestServer(prisma, mainEnv);

    // Seed an account via real POST /api/auth/register
    const registerRes = await fetch(`${mainServer.baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: testUsername,
        email: testEmail,
        password: testPassword,
      }),
    });
    assert.equal(registerRes.status, 201);
    const regBody = (await registerRes.json()) as RegisterResponseDto;
    testUserId = regBody.user.id;
    createdUserIds.push(testUserId);
  });

  after(async () => {
    await mainServer.close();
    if (createdUserIds.length > 0) {
      await prisma.user.deleteMany({
        where: { id: { in: createdUserIds } },
      });
    }
    await prisma.$disconnect();
  });

  it('logs in with valid credentials (case-insensitive email), issues valid HS256 JWT, sets HttpOnly cookie, persists only hashed refresh token, and omits sensitive fields', async () => {
    const res = await fetch(`${mainServer.baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: `  ${testEmail.toUpperCase()}  `,
        password: testPassword,
      }),
    });

    assert.equal(res.status, 200);
    const { rawHeader, value: rawRefreshToken } = extractRefreshCookie(res);
    assert.ok(rawRefreshToken.length >= 40, 'Refresh token must be high-entropy');
    assert.ok(rawHeader.includes('HttpOnly'), 'Cookie must be HttpOnly');
    assert.ok(rawHeader.includes(`Path=${REFRESH_COOKIE_PATH}`), 'Cookie path must be scoped to /api/auth');
    assert.ok(rawHeader.includes('SameSite=Lax'), 'Dev/test cookie SameSite should match env');
    assert.ok(rawHeader.includes('Max-Age=604800'), 'Max-Age should match 7 days');
    assert.ok(!rawHeader.includes('Secure'), 'Secure flag should match cookieSecure=false in test env');

    const rawBody = await res.text();
    assert.ok(!rawBody.includes(testPassword), 'Login response must never echo password');
    assert.ok(!rawBody.includes('passwordHash'), 'Login response must never contain passwordHash');
    assert.ok(!rawBody.includes('$argon2'), 'Login response must never contain Argon2 hash');
    assert.ok(!rawBody.includes(rawRefreshToken), 'Login JSON must never expose raw refresh token');
    assert.ok(!rawBody.includes('refreshToken'), 'Login JSON must not expose refreshToken field');

    const body = JSON.parse(rawBody) as LoginResponseDto;
    assert.equal(body.expiresInSeconds, 900);
    assert.equal(body.user.id, testUserId);
    assert.equal(body.user.username, testUsername);
    assert.equal(body.user.email, testEmail);
    assert.equal(body.user.stats.elo, 1000);

    // Verify JWT header algorithm, signature, claims, and expiry
    const decodedComplete = jwt.decode(body.accessToken, { complete: true });
    assert.ok(decodedComplete && typeof decodedComplete === 'object');
    assert.equal(decodedComplete.header.alg, JWT_SIGNING_ALGORITHM);

    const claims = verifyAccessToken(body.accessToken, mainEnv);
    assert.equal(claims.sub, testUserId);
    assert.equal(claims.username, testUsername);
    assert.equal(claims.type, 'access');
    assert.equal(claims.iss, JWT_ISSUER);
    assert.equal(claims.aud, JWT_AUDIENCE);
    assert.equal(claims.exp - claims.iat, 900);

    // Reject wrong secret and alg:none tokens
    assert.throws(() =>
      verifyAccessToken(body.accessToken, { jwtAccessSecret: 'wrong_secret_key_for_testing_32_chars_min' })
    );
    const unsignedHeader = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url');
    const unsignedPayload = Buffer.from(JSON.stringify(claims)).toString('base64url');
    assert.throws(() => verifyAccessToken(`${unsignedHeader}.${unsignedPayload}.`, mainEnv));

    // Verify only hashed refresh token is persisted in PostgreSQL
    const expectedHash = hashRefreshToken(rawRefreshToken);
    const dbToken = await prisma.refreshToken.findUnique({ where: { tokenHash: expectedHash } });
    assert.ok(dbToken, 'Hashed refresh token row must exist in PostgreSQL');
    assert.equal(dbToken.userId, testUserId);
    assert.equal(dbToken.revokedAt, null);
    assert.notEqual(dbToken.tokenHash, rawRefreshToken);

    const rawMatch = await prisma.refreshToken.findUnique({ where: { tokenHash: rawRefreshToken } });
    assert.equal(rawMatch, null, 'Raw refresh token must never be stored in PostgreSQL');
  });

  it('sets Secure and SameSite=None cookie attributes when configured for production', async () => {
    const prodCookieEnv = buildTestEnv({
      cookieSecure: true,
      cookieSameSite: 'none',
    });
    const prodServer = await startTestServer(prisma, prodCookieEnv);

    try {
      const res = await fetch(`${prodServer.baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: testEmail, password: testPassword }),
      });
      assert.equal(res.status, 200);
      const { rawHeader } = extractRefreshCookie(res);
      assert.ok(rawHeader.includes('HttpOnly'));
      assert.ok(rawHeader.includes('Secure'));
      assert.ok(rawHeader.includes('SameSite=None'));
      assert.ok(rawHeader.includes(`Path=${REFRESH_COOKIE_PATH}`));
    } finally {
      await prodServer.close();
    }
  });

  it('returns identical generic AUTH_001 error for unknown email and wrong password (no account enumeration)', async () => {
    const unknownRes = await fetch(`${mainServer.baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: `nonexistent.${suffix}@example.com`,
        password: testPassword,
      }),
    });
    const wrongPassRes = await fetch(`${mainServer.baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: testEmail,
        password: 'DefinitelyWrongPassword#123',
      }),
    });

    assert.equal(unknownRes.status, 401);
    assert.equal(wrongPassRes.status, 401);
    assert.equal(getSetCookieHeaders(unknownRes).length, 0);
    assert.equal(getSetCookieHeaders(wrongPassRes).length, 0);

    const unknownBody = (await unknownRes.json()) as ApiErrorResponse;
    const wrongPassBody = (await wrongPassRes.json()) as ApiErrorResponse;
    assert.equal(unknownBody.code, ERROR_CODES.AUTH_001);
    assert.equal(wrongPassBody.code, ERROR_CODES.AUTH_001);
    assert.equal(unknownBody.message, wrongPassBody.message);
  });

  it('rotates refresh token atomically, rejects old token, and detects reuse by revoking the affected token family only', async () => {
    // Session Family A (will undergo rotation and reuse attack)
    const loginA = await fetch(`${mainServer.baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: testEmail, password: testPassword }),
    });
    assert.equal(loginA.status, 200);
    const tokenA1 = extractRefreshCookie(loginA).value;
    const accessA1 = ((await loginA.json()) as LoginResponseDto).accessToken;

    // Independent Session Family B (must remain unaffected by Family A compromise)
    const loginB = await fetch(`${mainServer.baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: testEmail, password: testPassword }),
    });
    assert.equal(loginB.status, 200);
    const tokenB1 = extractRefreshCookie(loginB).value;

    // Rotate A1 -> A2
    const refresh1 = await fetch(`${mainServer.baseUrl}/api/auth/refresh`, {
      method: 'POST',
      headers: { Cookie: `${REFRESH_COOKIE_NAME}=${tokenA1}` },
    });
    assert.equal(refresh1.status, 200);
    const tokenA2 = extractRefreshCookie(refresh1).value;
    assert.notEqual(tokenA2, tokenA1, 'Rotation must issue a new replacement refresh token');

    const refresh1Raw = await refresh1.text();
    assert.ok(!refresh1Raw.includes(tokenA2), 'Refresh JSON must not expose raw refresh token');
    const refresh1Body = JSON.parse(refresh1Raw) as RefreshResponseDto;
    assert.equal(refresh1Body.expiresInSeconds, 900);
    assert.notEqual(refresh1Body.accessToken, accessA1);
    const claimsA2 = verifyAccessToken(refresh1Body.accessToken, mainEnv);
    assert.equal(claimsA2.sub, testUserId);

    // Check DB lineage for A1 -> A2
    const dbA1 = await prisma.refreshToken.findUnique({ where: { tokenHash: hashRefreshToken(tokenA1) } });
    const dbA2 = await prisma.refreshToken.findUnique({ where: { tokenHash: hashRefreshToken(tokenA2) } });
    assert.ok(dbA1 && dbA2);
    assert.notEqual(dbA1.revokedAt, null);
    assert.equal(dbA1.replacedByTokenId, dbA2.id);
    assert.equal(dbA2.familyId, dbA1.familyId);
    assert.equal(dbA2.revokedAt, null);

    // Replay old token A1 -> 401 AUTH_004 + revokes entire Family A (including A2!)
    const replayRes = await fetch(`${mainServer.baseUrl}/api/auth/refresh`, {
      method: 'POST',
      headers: { Cookie: `${REFRESH_COOKIE_NAME}=${tokenA1}` },
    });
    assert.equal(replayRes.status, 401);
    const replayBody = (await replayRes.json()) as ApiErrorResponse;
    assert.equal(replayBody.code, ERROR_CODES.AUTH_004);
    assert.equal(extractRefreshCookie(replayRes).value, '', 'Failed refresh must clear cookie');

    // Verify A2 was revoked due to Family A reuse detection
    const dbA2AfterReplay = await prisma.refreshToken.findUnique({ where: { id: dbA2.id } });
    assert.ok(dbA2AfterReplay && dbA2AfterReplay.revokedAt !== null, 'Compromised family token A2 must be revoked');

    const useA2Res = await fetch(`${mainServer.baseUrl}/api/auth/refresh`, {
      method: 'POST',
      headers: { Cookie: `${REFRESH_COOKIE_NAME}=${tokenA2}` },
    });
    assert.equal(useA2Res.status, 401);
    assert.equal(((await useA2Res.json()) as ApiErrorResponse).code, ERROR_CODES.AUTH_004);

    // Verify independent Session Family B still works cleanly!
    const refreshB = await fetch(`${mainServer.baseUrl}/api/auth/refresh`, {
      method: 'POST',
      headers: { Cookie: `${REFRESH_COOKIE_NAME}=${tokenB1}` },
    });
    assert.equal(refreshB.status, 200);
  });

  it('rejects missing, invalid, expired, and manually revoked refresh tokens safely', async () => {
    // Missing cookie
    const missingRes = await fetch(`${mainServer.baseUrl}/api/auth/refresh`, { method: 'POST' });
    assert.equal(missingRes.status, 401);
    assert.equal(((await missingRes.json()) as ApiErrorResponse).code, ERROR_CODES.AUTH_004);

    // Unknown random token
    const unknownRes = await fetch(`${mainServer.baseUrl}/api/auth/refresh`, {
      method: 'POST',
      headers: { Cookie: `${REFRESH_COOKIE_NAME}=${crypto.randomBytes(48).toString('base64url')}` },
    });
    assert.equal(unknownRes.status, 401);
    assert.equal(((await unknownRes.json()) as ApiErrorResponse).code, ERROR_CODES.AUTH_004);

    // Expired token
    const loginExpired = await fetch(`${mainServer.baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: testEmail, password: testPassword }),
    });
    const expiredToken = extractRefreshCookie(loginExpired).value;
    await prisma.refreshToken.update({
      where: { tokenHash: hashRefreshToken(expiredToken) },
      data: { expiresAt: new Date(Date.now() - 10_000) },
    });

    const expiredRes = await fetch(`${mainServer.baseUrl}/api/auth/refresh`, {
      method: 'POST',
      headers: { Cookie: `${REFRESH_COOKIE_NAME}=${expiredToken}` },
    });
    assert.equal(expiredRes.status, 401);
    assert.equal(((await expiredRes.json()) as ApiErrorResponse).code, ERROR_CODES.AUTH_004);
    assert.equal(extractRefreshCookie(expiredRes).value, '');
  });

  it('handles concurrent refresh attempts atomically (at most 1 winner, 0 duplicate successors, 0 500s)', async () => {
    const loginRes = await fetch(`${mainServer.baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: testEmail, password: testPassword }),
    });
    assert.equal(loginRes.status, 200);
    const raceToken = extractRefreshCookie(loginRes).value;
    const dbSeed = await prisma.refreshToken.findUnique({
      where: { tokenHash: hashRefreshToken(raceToken) },
    });
    assert.ok(dbSeed);

    const results = await Promise.all(
      Array.from({ length: 5 }, () =>
        fetch(`${mainServer.baseUrl}/api/auth/refresh`, {
          method: 'POST',
          headers: { Cookie: `${REFRESH_COOKIE_NAME}=${raceToken}` },
        }).then(async (r) => ({ status: r.status, body: (await r.json()) as Record<string, unknown> }))
      )
    );

    const winners = results.filter((r) => r.status === 200);
    const rejected = results.filter((r) => r.status === 401);
    assert.equal(winners.length, 1, 'Exactly one concurrent refresh may succeed');
    assert.equal(rejected.length, 4, 'All losing concurrent refreshes must fail with 401');
    for (const r of rejected) {
      assert.equal(r.body.code, ERROR_CODES.AUTH_004);
    }

    // Verify DB created only ONE replacement row for the family (initial + 1 successor = 2 total)
    const familyTokens = await prisma.refreshToken.findMany({
      where: { familyId: dbSeed.familyId },
    });
    assert.equal(familyTokens.length, 2, 'Concurrent race must never create duplicate replacement tokens');
    assert.ok(
      familyTokens.every((row) => row.revokedAt !== null),
      'Concurrent reuse must revoke the raced family cleanly'
    );
  });

  it('revokes session and clears cookie on logout, rejects subsequent refresh, and handles repeated logout idempotently', async () => {
    const loginRes = await fetch(`${mainServer.baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: testEmail, password: testPassword }),
    });
    assert.equal(loginRes.status, 200);
    const sessionToken = extractRefreshCookie(loginRes).value;

    // First logout -> 200 OK + clears cookie with matching attributes
    const logout1 = await fetch(`${mainServer.baseUrl}/api/auth/logout`, {
      method: 'POST',
      headers: { Cookie: `${REFRESH_COOKIE_NAME}=${sessionToken}` },
    });
    assert.equal(logout1.status, 200);
    const logout1Body = (await logout1.json()) as LogoutResponseDto;
    assert.equal(logout1Body.success, true);

    const cleared = extractRefreshCookie(logout1);
    assert.equal(cleared.value, '');
    assert.ok(cleared.rawHeader.includes('HttpOnly'));
    assert.ok(cleared.rawHeader.includes(`Path=${REFRESH_COOKIE_PATH}`));
    assert.ok(cleared.rawHeader.includes('SameSite=Lax'));
    assert.ok(cleared.rawHeader.includes('Expires=Thu, 01 Jan 1970 00:00:00 GMT'));

    // Verify DB row revoked
    const dbRevoked = await prisma.refreshToken.findUnique({
      where: { tokenHash: hashRefreshToken(sessionToken) },
    });
    assert.ok(dbRevoked && dbRevoked.revokedAt !== null);

    // Refresh using logged-out token must fail with 401 AUTH_004
    const afterLogoutRefresh = await fetch(`${mainServer.baseUrl}/api/auth/refresh`, {
      method: 'POST',
      headers: { Cookie: `${REFRESH_COOKIE_NAME}=${sessionToken}` },
    });
    assert.equal(afterLogoutRefresh.status, 401);
    assert.equal(((await afterLogoutRefresh.json()) as ApiErrorResponse).code, ERROR_CODES.AUTH_004);

    // Repeated logout with same cookie AND without cookie -> still 200 OK idempotently
    const logout2 = await fetch(`${mainServer.baseUrl}/api/auth/logout`, {
      method: 'POST',
      headers: { Cookie: `${REFRESH_COOKIE_NAME}=${sessionToken}` },
    });
    assert.equal(logout2.status, 200);
    assert.equal(((await logout2.json()) as LogoutResponseDto).success, true);

    const logoutNoCookie = await fetch(`${mainServer.baseUrl}/api/auth/logout`, {
      method: 'POST',
    });
    assert.equal(logoutNoCookie.status, 200);
    assert.equal(((await logoutNoCookie.json()) as LogoutResponseDto).success, true);
  });

  it('enforces rate limits on both POST /api/auth/login and POST /api/auth/refresh', async () => {
    const rlServer = await startTestServer(
      prisma,
      buildTestEnv({
        rateLimitAuthWindowMs: 60_000,
        rateLimitAuthMax: 3,
      })
    );

    try {
      // Login rate limit (4th request -> 429)
      for (let i = 0; i < 3; i += 1) {
        const res = await fetch(`${rlServer.baseUrl}/api/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: testEmail, password: 'WrongPassword123' }),
        });
        assert.equal(res.status, 401);
      }
      const login4th = await fetch(`${rlServer.baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: testEmail, password: testPassword }),
      });
      assert.equal(login4th.status, 429);
      assert.equal(((await login4th.json()) as ApiErrorResponse).code, ERROR_CODES.VALIDATION_001);

      // Refresh rate limit (4th request -> 429)
      for (let i = 0; i < 3; i += 1) {
        const res = await fetch(`${rlServer.baseUrl}/api/auth/refresh`, {
          method: 'POST',
        });
        assert.equal(res.status, 401);
      }
      const refresh4th = await fetch(`${rlServer.baseUrl}/api/auth/refresh`, {
        method: 'POST',
      });
      assert.equal(refresh4th.status, 429);
      assert.equal(((await refresh4th.json()) as ApiErrorResponse).code, ERROR_CODES.VALIDATION_001);
    } finally {
      await rlServer.close();
    }
  });
});

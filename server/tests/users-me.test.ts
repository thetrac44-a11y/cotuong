import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, describe, it } from 'node:test';
import type { PrismaClient } from '@prisma/client';
import jwt from 'jsonwebtoken';
import {
  DEFAULT_AVATAR_PRESET,
  ERROR_CODES,
  type ApiErrorResponse,
  type CurrentUserDto,
  type LoginResponseDto,
  type RegisterResponseDto,
} from '@xiangqi-social/shared';
import { createApp } from '../src/app.ts';
import { loadEnv, type ServerEnv } from '../src/config/env.ts';
import { REFRESH_COOKIE_NAME } from '../src/lib/cookies.ts';
import {
  JWT_AUDIENCE,
  JWT_ISSUER,
  JWT_SIGNING_ALGORITHM,
} from '../src/lib/jwt.ts';
import { checkDatabaseHealth, createPrismaClient } from '../src/lib/prisma.ts';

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

function extractRefreshCookieValue(res: Response): string {
  const headers = res.headers as Headers & { getSetCookie?: () => string[] };
  const cookies =
    typeof headers.getSetCookie === 'function'
      ? headers.getSetCookie()
      : res.headers.get('set-cookie')
        ? [res.headers.get('set-cookie')!]
        : [];
  const match = cookies.find((header) => header.startsWith(`${REFRESH_COOKIE_NAME}=`));
  assert.ok(match, 'Expected refresh cookie on login');
  return (match.split(';')[0] ?? '').slice(`${REFRESH_COOKIE_NAME}=`.length);
}

describe('M3B.3.1 — GET /api/users/me & JWT Authentication Middleware', () => {
  let prisma: PrismaClient;
  let testEnv: ServerEnv;
  let baseUrl = '';
  let server: http.Server;
  const suffix = crypto.randomBytes(3).toString('hex');
  const createdUserIds: string[] = [];

  const testUsername = `MeUser_${suffix}`;
  const testEmail = `meuser.${suffix}@example.com`;
  const testPassword = 'CurrentUserSecret#2026';
  let testUserId = '';
  let validAccessToken = '';
  let opaqueRefreshToken = '';

  before(async () => {
    prisma = createPrismaClient(baseEnv.databaseUrl);
    const healthy = await checkDatabaseHealth(prisma);
    assert.equal(healthy, true, 'PostgreSQL test database must be reachable');

    testEnv = buildTestEnv();
    const app = createApp({
      env: testEnv,
      prisma,
      checkDbHealth: () => checkDatabaseHealth(prisma),
    });
    server = http.createServer(app);
    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', () => resolve());
    });
    const { port } = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${port}`;

    // Register & login via live M3B.1 + M3B.2 endpoints
    const regRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: testUsername,
        email: testEmail,
        password: testPassword,
      }),
    });
    assert.equal(regRes.status, 201);
    const regBody = (await regRes.json()) as RegisterResponseDto;
    testUserId = regBody.user.id;
    createdUserIds.push(testUserId);

    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: testEmail,
        password: testPassword,
      }),
    });
    assert.equal(loginRes.status, 200);
    opaqueRefreshToken = extractRefreshCookieValue(loginRes);
    const loginBody = (await loginRes.json()) as LoginResponseDto;
    validAccessToken = loginBody.accessToken;
  });

  after(async () => {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
    if (createdUserIds.length > 0) {
      await prisma.user.deleteMany({
        where: { id: { in: createdUserIds } },
      });
    }
    await prisma.$disconnect();
  });

  it('returns the exact safe CurrentUserDto with live playerStats for a valid access JWT and exposes no sensitive fields', async () => {
    // Update player_stats directly in PostgreSQL to verify live DB read
    await prisma.playerStats.update({
      where: { userId: testUserId },
      data: {
        elo: 1142,
        wins: 6,
        losses: 2,
        draws: 1,
        totalGames: 9,
      },
    });

    const res = await fetch(`${baseUrl}/api/users/me`, {
      headers: {
        Authorization: `Bearer ${validAccessToken}`,
      },
    });

    assert.equal(res.status, 200);
    const rawBody = await res.text();

    // Ensure zero sensitive fields or internal secrets appear in response
    assert.ok(!rawBody.includes(testPassword));
    assert.ok(!rawBody.includes('passwordHash'));
    assert.ok(!rawBody.includes('password_hash'));
    assert.ok(!rawBody.includes('$argon2'));
    assert.ok(!rawBody.includes('refreshToken'));
    assert.ok(!rawBody.includes('tokenHash'));
    assert.ok(!rawBody.includes(testEmail), 'M3B.3.1 CurrentUserDto must contain only the specified fields');
    assert.ok(!rawBody.includes('updatedAt'));
    assert.ok(!rawBody.includes(testEnv.jwtAccessSecret));

    const body = JSON.parse(rawBody) as CurrentUserDto;
    assert.deepEqual(
      Object.keys(body).sort(),
      ['avatarPreset', 'avatarUrl', 'createdAt', 'displayName', 'id', 'playerStats', 'username']
    );
    assert.equal(body.id, testUserId);
    assert.equal(body.username, testUsername);
    assert.equal(body.displayName, testUsername);
    assert.equal(body.avatarPreset, DEFAULT_AVATAR_PRESET);
    assert.equal(body.avatarUrl, null);
    assert.ok(!Number.isNaN(Date.parse(body.createdAt)));
    assert.deepEqual(body.playerStats, {
      elo: 1142,
      wins: 6,
      losses: 2,
      draws: 1,
      totalGames: 9,
    });
  });

  it('rejects missing Authorization header with standardized 401 AUTH_004', async () => {
    const res = await fetch(`${baseUrl}/api/users/me`);
    assert.equal(res.status, 401);
    const body = (await res.json()) as ApiErrorResponse;
    assert.equal(body.code, ERROR_CODES.AUTH_004);
  });

  it('rejects malformed Bearer authorization headers with 401 AUTH_004 and zero internal JWT errors', async () => {
    const malformedHeaders = [
      '',
      'Bearer',
      'Bearer ',
      'Bearer not-a-jwt-token',
      'Bearer a.b.c extra-segment',
      `Basic ${Buffer.from('user:pass').toString('base64')}`,
      validAccessToken, // missing "Bearer " prefix
      `bearer ${validAccessToken}`, // wrong scheme casing
    ];

    for (const authHeader of malformedHeaders) {
      const res = await fetch(`${baseUrl}/api/users/me`, {
        headers: { Authorization: authHeader },
      });
      assert.equal(res.status, 401, `Expected 401 for Authorization="${authHeader}"`);
      const text = await res.text();
      assert.ok(!text.includes('jwt malformed'));
      assert.ok(!text.includes('JsonWebTokenError'));
      const body = JSON.parse(text) as ApiErrorResponse;
      assert.equal(body.code, ERROR_CODES.AUTH_004);
    }
  });

  it('rejects expired JWT, wrong signing secret, wrong issuer, and wrong audience with 401 AUTH_004', async () => {
    const expiredToken = jwt.sign(
      { username: testUsername, type: 'access' },
      testEnv.jwtAccessSecret,
      {
        algorithm: JWT_SIGNING_ALGORITHM,
        subject: testUserId,
        issuer: JWT_ISSUER,
        audience: JWT_AUDIENCE,
        expiresIn: -30,
        jwtid: crypto.randomUUID(),
      }
    );

    const wrongSecretToken = jwt.sign(
      { username: testUsername, type: 'access' },
      'completely_different_signing_secret_32_plus_chars',
      {
        algorithm: JWT_SIGNING_ALGORITHM,
        subject: testUserId,
        issuer: JWT_ISSUER,
        audience: JWT_AUDIENCE,
        expiresIn: 900,
        jwtid: crypto.randomUUID(),
      }
    );

    const wrongIssuerToken = jwt.sign(
      { username: testUsername, type: 'access' },
      testEnv.jwtAccessSecret,
      {
        algorithm: JWT_SIGNING_ALGORITHM,
        subject: testUserId,
        issuer: 'wrong-issuer',
        audience: JWT_AUDIENCE,
        expiresIn: 900,
        jwtid: crypto.randomUUID(),
      }
    );

    const wrongAudienceToken = jwt.sign(
      { username: testUsername, type: 'access' },
      testEnv.jwtAccessSecret,
      {
        algorithm: JWT_SIGNING_ALGORITHM,
        subject: testUserId,
        issuer: JWT_ISSUER,
        audience: 'wrong-audience',
        expiresIn: 900,
        jwtid: crypto.randomUUID(),
      }
    );

    const algNoneToken = `${Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url')}.${Buffer.from(
      JSON.stringify({
        sub: testUserId,
        username: testUsername,
        type: 'access',
        iss: JWT_ISSUER,
        aud: JWT_AUDIENCE,
        jti: crypto.randomUUID(),
        iat: Math.floor(Date.now() / 1000),
        exp: Math.floor(Date.now() / 1000) + 900,
      })
    ).toString('base64url')}.`;

    for (const [label, token] of [
      ['expired', expiredToken],
      ['wrong secret', wrongSecretToken],
      ['wrong issuer', wrongIssuerToken],
      ['wrong audience', wrongAudienceToken],
      ['alg none', algNoneToken],
    ] as const) {
      const res = await fetch(`${baseUrl}/api/users/me`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      assert.equal(res.status, 401, `Expected 401 for ${label} token`);
      const text = await res.text();
      assert.ok(!text.includes('jwt expired'));
      assert.ok(!text.includes('invalid signature'));
      const body = JSON.parse(text) as ApiErrorResponse;
      assert.equal(body.code, ERROR_CODES.AUTH_004);
    }
  });

  it('rejects opaque refresh token and non-access JWT presented as an access token with 401 AUTH_004', async () => {
    // Opaque refresh token from Set-Cookie presented as Bearer token
    const opaqueRes = await fetch(`${baseUrl}/api/users/me`, {
      headers: { Authorization: `Bearer ${opaqueRefreshToken}` },
    });
    assert.equal(opaqueRes.status, 401);
    assert.equal(((await opaqueRes.json()) as ApiErrorResponse).code, ERROR_CODES.AUTH_004);

    // Signed JWT with type: 'refresh' (non-access token type)
    const refreshTypedJwt = jwt.sign(
      { username: testUsername, type: 'refresh' },
      testEnv.jwtAccessSecret,
      {
        algorithm: JWT_SIGNING_ALGORITHM,
        subject: testUserId,
        issuer: JWT_ISSUER,
        audience: JWT_AUDIENCE,
        expiresIn: 900,
        jwtid: crypto.randomUUID(),
      }
    );
    const nonAccessRes = await fetch(`${baseUrl}/api/users/me`, {
      headers: { Authorization: `Bearer ${refreshTypedJwt}` },
    });
    assert.equal(nonAccessRes.status, 401);
    assert.equal(((await nonAccessRes.json()) as ApiErrorResponse).code, ERROR_CODES.AUTH_004);
  });

  it('returns standardized 404 USER_001 when the authenticated account was deleted or does not exist', async () => {
    // Register & login a disposable account, then delete it from PostgreSQL
    const tempEmail = `deleted.${suffix}@example.com`;
    const tempUsername = `DelUser_${suffix}`;
    const regRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: tempUsername,
        email: tempEmail,
        password: testPassword,
      }),
    });
    assert.equal(regRes.status, 201);
    const tempUserId = ((await regRes.json()) as RegisterResponseDto).user.id;

    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: tempEmail, password: testPassword }),
    });
    assert.equal(loginRes.status, 200);
    const tempToken = ((await loginRes.json()) as LoginResponseDto).accessToken;

    await prisma.user.delete({ where: { id: tempUserId } });

    const deletedRes = await fetch(`${baseUrl}/api/users/me`, {
      headers: { Authorization: `Bearer ${tempToken}` },
    });
    assert.equal(deletedRes.status, 404);
    assert.equal(((await deletedRes.json()) as ApiErrorResponse).code, ERROR_CODES.USER_001);

    // Nonexistent random UUID in valid access JWT
    const ghostToken = jwt.sign(
      { username: 'ghost_user', type: 'access' },
      testEnv.jwtAccessSecret,
      {
        algorithm: JWT_SIGNING_ALGORITHM,
        subject: crypto.randomUUID(),
        issuer: JWT_ISSUER,
        audience: JWT_AUDIENCE,
        expiresIn: 900,
        jwtid: crypto.randomUUID(),
      }
    );
    const ghostRes = await fetch(`${baseUrl}/api/users/me`, {
      headers: { Authorization: `Bearer ${ghostToken}` },
    });
    assert.equal(ghostRes.status, 404);
    assert.equal(((await ghostRes.json()) as ApiErrorResponse).code, ERROR_CODES.USER_001);
  });

  it('keeps excluded M4+ game and voice endpoints unmounted (404) even with a valid access JWT', async () => {
    for (const endpoint of ['/api/games/active', '/api/games/history', '/api/voice/ice-servers'] as const) {
      const res = await fetch(`${baseUrl}${endpoint}`, {
        headers: { Authorization: `Bearer ${validAccessToken}` },
      });
      assert.equal(res.status, 404, `${endpoint} must remain unmounted in M3B.3`);
    }
  });
});

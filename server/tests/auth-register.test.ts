import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, describe, it } from 'node:test';
import type { PrismaClient } from '@prisma/client';
import {
  CONFIG_DEFAULTS,
  DEFAULT_AVATAR_PRESET,
  ERROR_CODES,
  type ApiErrorResponse,
  type RegisterResponseDto,
} from '@xiangqi-social/shared';
import { createApp } from '../src/app.ts';
import { loadEnv, type ServerEnv } from '../src/config/env.ts';
import { AppError } from '../src/lib/app-error.ts';
import { verifyPassword } from '../src/lib/password.ts';
import { checkDatabaseHealth, createPrismaClient } from '../src/lib/prisma.ts';
import { registerUser } from '../src/modules/auth/register.service.ts';

const baseEnv = loadEnv();

function buildTestEnv(overrides: Partial<ServerEnv> = {}): ServerEnv {
  return {
    ...baseEnv,
    nodeEnv: 'test',
    port: 0,
    rateLimitAuthWindowMs: 60_000,
    rateLimitAuthMax: 100,
    ...overrides,
  };
}

async function startTestServer(prisma: PrismaClient, env: ServerEnv): Promise<{
  baseUrl: string;
  close: () => Promise<void>;
}> {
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

describe('M3B.1 — POST /api/auth/register PostgreSQL integration & security tests', () => {
  let prisma: PrismaClient;
  let mainServer: { baseUrl: string; close: () => Promise<void> };
  const suffix = crypto.randomBytes(3).toString('hex');
  const createdUserIds: string[] = [];

  before(async () => {
    prisma = createPrismaClient(baseEnv.databaseUrl);
    const healthy = await checkDatabaseHealth(prisma);
    assert.equal(healthy, true, 'PostgreSQL test database must be reachable');
    mainServer = await startTestServer(prisma, buildTestEnv());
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

  it('registers a valid account, normalizes email, preserves username casing, hashes with Argon2id, creates player_stats atomically, and omits sensitive fields', async () => {
    const plainPassword = 'StrongXiangqiPass#2026';
    const rawUsername = `  HoangAnh_${suffix}  `;
    const expectedUsername = `HoangAnh_${suffix}`;
    const rawEmail = `  HoangAnh.${suffix}@Example.COM  `;
    const expectedEmail = `hoanganh.${suffix}@example.com`;

    const res = await fetch(`${mainServer.baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: rawUsername,
        email: rawEmail,
        password: plainPassword,
        confirmPassword: plainPassword,
      }),
    });

    assert.equal(res.status, 201);
    assert.equal(res.headers.get('set-cookie'), null, 'M3B.1 must not issue cookies');

    const rawBody = await res.text();
    assert.ok(!rawBody.includes(plainPassword), 'Response must never echo plaintext password');
    assert.ok(!rawBody.includes('passwordHash'), 'Response must never include passwordHash');
    assert.ok(!rawBody.includes('password_hash'), 'Response must never include password_hash');
    assert.ok(!rawBody.includes('$argon2'), 'Response must never include password hash');
    assert.ok(!rawBody.includes('accessToken'), 'M3B.1 must not issue access tokens');
    assert.ok(!rawBody.includes('refreshToken'), 'M3B.1 must not issue refresh tokens');

    const parsed = JSON.parse(rawBody) as RegisterResponseDto;
    createdUserIds.push(parsed.user.id);

    assert.equal(parsed.user.username, expectedUsername);
    assert.equal(parsed.user.displayName, expectedUsername);
    assert.equal(parsed.user.email, expectedEmail);
    assert.equal(parsed.user.avatarPreset, DEFAULT_AVATAR_PRESET);
    assert.equal(parsed.user.avatarUrl, null);
    assert.deepEqual(parsed.user.stats, {
      elo: CONFIG_DEFAULTS.INITIAL_ELO,
      wins: 0,
      losses: 0,
      draws: 0,
      totalGames: 0,
    });

    // Verify PostgreSQL records directly
    const dbUser = await prisma.user.findUnique({
      where: { id: parsed.user.id },
      include: { stats: true },
    });
    assert.ok(dbUser, 'User row must exist in PostgreSQL');
    assert.equal(dbUser.username, expectedUsername);
    assert.equal(dbUser.displayName, expectedUsername);
    assert.equal(dbUser.email, expectedEmail);
    assert.equal(dbUser.avatarPreset, DEFAULT_AVATAR_PRESET);
    assert.equal(dbUser.avatarUrl, null);
    assert.ok(dbUser.passwordHash.startsWith('$argon2id$'), 'Password must be hashed with Argon2id');
    assert.notEqual(dbUser.passwordHash, plainPassword);
    assert.equal(await verifyPassword(dbUser.passwordHash, plainPassword), true);
    assert.equal(await verifyPassword(dbUser.passwordHash, 'WrongPassword123'), false);

    assert.ok(dbUser.stats, 'player_stats row must be created atomically');
    assert.equal(dbUser.stats.elo, 1000);
    assert.equal(dbUser.stats.wins, 0);
    assert.equal(dbUser.stats.losses, 0);
    assert.equal(dbUser.stats.draws, 0);
    assert.equal(dbUser.stats.totalGames, 0);
  });

  it('rejects invalid email, invalid username, mismatched confirmPassword, and forbidden extra fields', async () => {
    const invalidPayloads: Record<string, unknown>[] = [
      { username: 'ab', email: `u1_${suffix}@example.com`, password: 'ValidPassword123' },
      { username: 'a'.repeat(21), email: `u2_${suffix}@example.com`, password: 'ValidPassword123' },
      { username: 'bad-name!', email: `u3_${suffix}@example.com`, password: 'ValidPassword123' },
      { username: `ok_${suffix}`, email: 'invalid-email', password: 'ValidPassword123' },
      {
        username: `ok2_${suffix}`,
        email: `u4_${suffix}@example.com`,
        password: 'ValidPassword123',
        confirmPassword: 'MismatchPassword',
      },
      {
        username: `ok3_${suffix}`,
        email: `u5_${suffix}@example.com`,
        password: 'ValidPassword123',
        elo: 9999,
      },
      {
        username: `ok4_${suffix}`,
        email: `u6_${suffix}@example.com`,
        password: 'ValidPassword123',
        avatarUrl: 'https://evil.example/img.png',
      },
    ];

    for (const payload of invalidPayloads) {
      const res = await fetch(`${mainServer.baseUrl}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      assert.equal(res.status, 400, `Expected 400 for payload ${JSON.stringify(payload)}`);
      const body = (await res.json()) as ApiErrorResponse;
      assert.equal(body.code, ERROR_CODES.VALIDATION_001);
    }
  });

  it('enforces password minimum (8) and maximum (128) length boundaries', async () => {
    // 7 chars -> rejected (400)
    const tooShortRes = await fetch(`${mainServer.baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: `pw7_${suffix}`,
        email: `pw7_${suffix}@example.com`,
        password: '1234567',
      }),
    });
    assert.equal(tooShortRes.status, 400);

    // 8 chars -> accepted (201)
    const minOkRes = await fetch(`${mainServer.baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: `pw8_${suffix}`,
        email: `pw8_${suffix}@example.com`,
        password: '12345678',
      }),
    });
    assert.equal(minOkRes.status, 201);
    const minOkBody = (await minOkRes.json()) as RegisterResponseDto;
    createdUserIds.push(minOkBody.user.id);

    // 128 chars -> accepted (201)
    const maxPassword = 'P'.repeat(128);
    const maxOkRes = await fetch(`${mainServer.baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: `pw128_${suffix}`,
        email: `pw128_${suffix}@example.com`,
        password: maxPassword,
      }),
    });
    assert.equal(maxOkRes.status, 201);
    const maxOkBody = (await maxOkRes.json()) as RegisterResponseDto;
    createdUserIds.push(maxOkBody.user.id);

    const dbMaxUser = await prisma.user.findUnique({ where: { id: maxOkBody.user.id } });
    assert.ok(dbMaxUser);
    assert.equal(await verifyPassword(dbMaxUser.passwordHash, maxPassword), true);

    // 129 chars -> rejected (400)
    const tooLongRes = await fetch(`${mainServer.baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: `pw129_${suffix}`,
        email: `pw129_${suffix}@example.com`,
        password: 'P'.repeat(129),
      }),
    });
    assert.equal(tooLongRes.status, 400);
  });

  it('rejects duplicate email (AUTH_002) and duplicate username (AUTH_003) including case variants without leaking DB errors', async () => {
    const seedRes = await fetch(`${mainServer.baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: `DupUser_${suffix}`,
        email: `dupuser.${suffix}@example.com`,
        password: 'ValidPassword123',
      }),
    });
    assert.equal(seedRes.status, 201);
    const seedBody = (await seedRes.json()) as RegisterResponseDto;
    createdUserIds.push(seedBody.user.id);

    // Case-variant duplicate email -> 409 AUTH_002
    const dupEmailRes = await fetch(`${mainServer.baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: `OtherU_${suffix}`,
        email: `DUPUSER.${suffix}@EXAMPLE.COM`,
        password: 'ValidPassword123',
      }),
    });
    assert.equal(dupEmailRes.status, 409);
    const dupEmailText = await dupEmailRes.text();
    assert.ok(!dupEmailText.includes('users_email_lower_uidx'));
    assert.ok(!dupEmailText.includes('Prisma'));
    const dupEmailBody = JSON.parse(dupEmailText) as ApiErrorResponse;
    assert.equal(dupEmailBody.code, ERROR_CODES.AUTH_002);

    // Case-variant duplicate username -> 409 AUTH_003
    const dupUserRes = await fetch(`${mainServer.baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: `dupuser_${suffix}`,
        email: `other.${suffix}@example.com`,
        password: 'ValidPassword123',
      }),
    });
    assert.equal(dupUserRes.status, 409);
    const dupUserText = await dupUserRes.text();
    assert.ok(!dupUserText.includes('users_username_lower_uidx'));
    assert.ok(!dupUserText.includes('Prisma'));
    const dupUserBody = JSON.parse(dupUserText) as ApiErrorResponse;
    assert.equal(dupUserBody.code, ERROR_CODES.AUTH_003);
  });

  it('handles concurrent case-variant duplicate registrations atomically at the PostgreSQL layer', async () => {
    // 5 concurrent email-race requests
    const emailRaceResponses = await Promise.all(
      [
        `raceE.${suffix}@example.com`,
        `RACEE.${suffix}@example.com`,
        `RaceE.${suffix}@Example.com`,
        `rAcEe.${suffix}@EXAMPLE.COM`,
        `racee.${suffix}@EXAMPLE.com`,
      ].map((email, idx) =>
        fetch(`${mainServer.baseUrl}/api/auth/register`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            username: `RaceE_${suffix}_${idx}`,
            email,
            password: 'ValidPassword123',
          }),
        }).then(async (r) => ({ status: r.status, body: (await r.json()) as Record<string, unknown> }))
      )
    );

    const email201 = emailRaceResponses.filter((r) => r.status === 201);
    const email409 = emailRaceResponses.filter((r) => r.status === 409);
    assert.equal(email201.length, 1);
    assert.equal(email409.length, 4);
    for (const conflict of email409) {
      assert.equal(conflict.body.code, ERROR_CODES.AUTH_002);
    }
    const createdEmailUser = (email201[0]!.body as unknown as RegisterResponseDto).user;
    createdUserIds.push(createdEmailUser.id);

    // 5 concurrent username-race requests
    const userRaceResponses = await Promise.all(
      [
        `RaceU_${suffix}`,
        `raceu_${suffix}`,
        `RACEU_${suffix}`,
        `RaCeU_${suffix}`,
        `rAcEu_${suffix}`,
      ].map((username, idx) =>
        fetch(`${mainServer.baseUrl}/api/auth/register`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            username,
            email: `raceu_${suffix}_${idx}@example.com`,
            password: 'ValidPassword123',
          }),
        }).then(async (r) => ({ status: r.status, body: (await r.json()) as Record<string, unknown> }))
      )
    );

    const user201 = userRaceResponses.filter((r) => r.status === 201);
    const user409 = userRaceResponses.filter((r) => r.status === 409);
    assert.equal(user201.length, 1);
    assert.equal(user409.length, 4);
    for (const conflict of user409) {
      assert.equal(conflict.body.code, ERROR_CODES.AUTH_003);
    }
    const createdRaceUser = (user201[0]!.body as unknown as RegisterResponseDto).user;
    createdUserIds.push(createdRaceUser.id);
  });

  it('rolls back user creation atomically if player_stats creation fails inside the transaction', async () => {
    const rollbackUsername = `Atom_${suffix}`;
    const rollbackEmail = `atom.${suffix}@example.com`;

    const failingPrisma = new Proxy(prisma, {
      get(target, prop, receiver) {
        if (prop === '$transaction') {
          return async <T>(fn: (tx: PrismaClient) => Promise<T>): Promise<T> =>
            target.$transaction(async (realTx) => {
              const wrappedTx = new Proxy(realTx, {
                get(txTarget, txProp, txReceiver) {
                  if (txProp === 'playerStats') {
                    return {
                      create: async () => {
                        throw new Error('Injected stats failure for atomicity verification');
                      },
                    };
                  }
                  return Reflect.get(txTarget, txProp, txReceiver);
                },
              });
              return fn(wrappedTx as unknown as PrismaClient);
            });
        }
        return Reflect.get(target, prop, receiver);
      },
    });

    await assert.rejects(
      () =>
        registerUser(failingPrisma, {
          username: rollbackUsername,
          email: rollbackEmail,
          password: 'ValidPassword123',
        }),
      (err: unknown) =>
        err instanceof AppError &&
        err.statusCode === 500 &&
        err.code === ERROR_CODES.NETWORK_001 &&
        !err.message.includes('Injected')
    );

    const orphanCount = await prisma.user.count({
      where: { email: rollbackEmail },
    });
    assert.equal(orphanCount, 0, 'User row must be rolled back when player_stats creation fails');
  });

  it('enforces registration rate limiting with HTTP 429 and safe error body', async () => {
    const rateLimitedServer = await startTestServer(
      prisma,
      buildTestEnv({
        rateLimitAuthWindowMs: 60_000,
        rateLimitAuthMax: 3,
      })
    );

    try {
      for (let i = 0; i < 3; i += 1) {
        const res = await fetch(`${rateLimitedServer.baseUrl}/api/auth/register`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            username: 'x', // invalid so we do not even need to pollute DB while exercising limiter
            email: 'bad',
            password: 'short',
          }),
        });
        assert.equal(res.status, 400);
      }

      const fourthRes = await fetch(`${rateLimitedServer.baseUrl}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: `rl_${suffix}`,
          email: `rl_${suffix}@example.com`,
          password: 'ValidPassword123',
        }),
      });
      assert.equal(fourthRes.status, 429);
      const fourthBody = (await fourthRes.json()) as ApiErrorResponse;
      assert.equal(fourthBody.code, ERROR_CODES.VALIDATION_001);
      assert.ok(fourthRes.headers.get('ratelimit') || fourthRes.headers.get('retry-after'));
    } finally {
      await rateLimitedServer.close();
    }
  });

  it('keeps excluded M4+ endpoints unmounted (404) strictly respecting milestone boundary', async () => {
    for (const [method, endpoint] of [
      ['GET', '/api/games/active'],
      ['GET', '/api/games/history'],
      ['GET', '/api/voice/ice-servers'],
    ] as const) {
      const res = await fetch(`${mainServer.baseUrl}${endpoint}`, { method });
      assert.equal(res.status, 404, `${method} ${endpoint} must not exist in M3B.3.2`);
    }
  });
});

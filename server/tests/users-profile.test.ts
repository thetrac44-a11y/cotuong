import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, describe, it } from 'node:test';
import type { PrismaClient } from '@prisma/client';
import {
  AVATAR_PRESET_IDS,
  ERROR_CODES,
  type ApiErrorResponse,
  type CurrentUserDto,
  type LoginResponseDto,
  type PublicProfileDto,
  type RegisterResponseDto,
} from '@xiangqi-social/shared';
import { createApp } from '../src/app.ts';
import { loadEnv, type ServerEnv } from '../src/config/env.ts';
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

describe('M3B.3.2 — PATCH /api/users/me & GET /api/users/:username', () => {
  let prisma: PrismaClient;
  let testEnv: ServerEnv;
  let baseUrl = '';
  let server: http.Server;
  const suffix = crypto.randomBytes(3).toString('hex');
  const createdUserIds: string[] = [];

  const userAUsername = `ProfA_${suffix}`;
  const userAEmail = `profa.${suffix}@example.com`;
  const userAPassword = 'ProfileUserA#2026';
  let userAId = '';
  let userAToken = '';

  const userBUsername = `ProfB_${suffix}`;
  const userBEmail = `profb.${suffix}@example.com`;
  const userBPassword = 'ProfileUserB#2026';
  let userBToken = '';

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

    // Register & login User A and User B
    for (const spec of [
      {
        username: userAUsername,
        email: userAEmail,
        password: userAPassword,
        assign: (id: string, token: string) => {
          userAId = id;
          userAToken = token;
        },
      },
      {
        username: userBUsername,
        email: userBEmail,
        password: userBPassword,
        assign: (_id: string, token: string) => {
          userBToken = token;
        },
      },
    ]) {
      const regRes = await fetch(`${baseUrl}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: spec.username,
          email: spec.email,
          password: spec.password,
        }),
      });
      assert.equal(regRes.status, 201);
      const id = ((await regRes.json()) as RegisterResponseDto).user.id;
      createdUserIds.push(id);

      const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: spec.email, password: spec.password }),
      });
      assert.equal(loginRes.status, 200);
      const token = ((await loginRes.json()) as LoginResponseDto).accessToken;
      spec.assign(id, token);
    }

    // Seed non-default stats for User A to verify stats integrity & public projection
    await prisma.playerStats.update({
      where: { userId: userAId },
      data: {
        elo: 1275,
        wins: 12,
        losses: 4,
        draws: 2,
        totalGames: 18,
      },
    });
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

  it('updates displayName, avatarPreset, and avatarUrl: null cleanly, persists in PostgreSQL, and returns safe CurrentUserDto', async () => {
    const res = await fetch(`${baseUrl}/api/users/me`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${userAToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        displayName: '  Nguyễn Hoàng Anh  ',
        avatarPreset: 'gold_cannon',
        avatarUrl: null,
      }),
    });

    assert.equal(res.status, 200);
    const rawText = await res.text();
    assert.ok(!rawText.includes(userAPassword));
    assert.ok(!rawText.includes('passwordHash'));
    assert.ok(!rawText.includes('$argon2'));
    assert.ok(!rawText.includes(userAEmail));
    assert.ok(!rawText.includes('updatedAt'));

    const body = JSON.parse(rawText) as CurrentUserDto;
    assert.deepEqual(
      Object.keys(body).sort(),
      ['avatarPreset', 'avatarUrl', 'createdAt', 'displayName', 'id', 'playerStats', 'username']
    );
    assert.equal(body.id, userAId);
    assert.equal(body.username, userAUsername);
    assert.equal(body.displayName, 'Nguyễn Hoàng Anh');
    assert.equal(body.avatarPreset, 'gold_cannon');
    assert.equal(body.avatarUrl, null);
    assert.deepEqual(body.playerStats, {
      elo: 1275,
      wins: 12,
      losses: 4,
      draws: 2,
      totalGames: 18,
    });

    // Verify all 5 canonical presets are accepted
    for (const preset of AVATAR_PRESET_IDS) {
      const presetRes = await fetch(`${baseUrl}/api/users/me`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${userAToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ avatarPreset: preset }),
      });
      assert.equal(presetRes.status, 200);
      assert.equal(((await presetRes.json()) as CurrentUserDto).avatarPreset, preset);
    }

    // Confirm persistence directly in PostgreSQL
    const dbUser = await prisma.user.findUnique({ where: { id: userAId } });
    assert.ok(dbUser);
    assert.equal(dbUser.displayName, 'Nguyễn Hoàng Anh');
    assert.equal(dbUser.avatarPreset, 'amber_chariot');
    assert.equal(dbUser.avatarUrl, null);
  });

  it('rejects unauthenticated PATCH /api/users/me with 401 AUTH_004', async () => {
    const noAuth = await fetch(`${baseUrl}/api/users/me`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ displayName: 'Unauthorized Edit' }),
    });
    assert.equal(noAuth.status, 401);
    assert.equal(((await noAuth.json()) as ApiErrorResponse).code, ERROR_CODES.AUTH_004);

    const badAuth = await fetch(`${baseUrl}/api/users/me`, {
      method: 'PATCH',
      headers: {
        Authorization: 'Bearer invalid.jwt.token',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ displayName: 'Unauthorized Edit' }),
    });
    assert.equal(badAuth.status, 401);
    assert.equal(((await badAuth.json()) as ApiErrorResponse).code, ERROR_CODES.AUTH_004);
  });

  it('rejects invalid displayName, invalid avatarPreset, and any non-null avatarUrl (strict DEC-12 MVP policy)', async () => {
    const invalidDisplayNames: unknown[] = [
      '',
      '    ',
      'a'.repeat(31),
      'Bad\u0000Control',
      12345,
    ];
    for (const displayName of invalidDisplayNames) {
      const res = await fetch(`${baseUrl}/api/users/me`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${userAToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ displayName }),
      });
      assert.equal(res.status, 400, `Expected 400 for displayName=${JSON.stringify(displayName)}`);
      assert.equal(((await res.json()) as ApiErrorResponse).code, ERROR_CODES.VALIDATION_001);
    }

    const invalidPresets: unknown[] = ['', 'unknown_preset', '帥', 'RED_GENERAL', 42];
    for (const avatarPreset of invalidPresets) {
      const res = await fetch(`${baseUrl}/api/users/me`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${userAToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ avatarPreset }),
      });
      assert.equal(res.status, 400, `Expected 400 for avatarPreset=${JSON.stringify(avatarPreset)}`);
      assert.equal(((await res.json()) as ApiErrorResponse).code, ERROR_CODES.VALIDATION_001);
    }

    // Strict DEC-12 MVP policy: reject ALL non-null avatarUrl values (including HTTPS, HTTP, JS, data, preset IDs)
    const invalidAvatarUrls: unknown[] = [
      'https://cdn.example.com/avatar.png',
      'http://insecure.example.com/avatar.png',
      'javascript:alert(1)',
      'data:image/png;base64,iVBORw0KGgo=',
      'red_general',
      '',
      123,
    ];
    for (const avatarUrl of invalidAvatarUrls) {
      const res = await fetch(`${baseUrl}/api/users/me`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${userAToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ avatarUrl }),
      });
      assert.equal(res.status, 400, `Expected 400 for avatarUrl=${JSON.stringify(avatarUrl)}`);
      assert.equal(((await res.json()) as ApiErrorResponse).code, ERROR_CODES.VALIDATION_001);
    }
  });

  it('rejects empty bodies, unknown fields, privileged fields, and playerStats tampering without mutating DB', async () => {
    const forbiddenPayloads: Record<string, unknown>[] = [
      {},
      { id: crypto.randomUUID() },
      { username: `Hacked_${suffix}` },
      { displayName: 'Valid', username: `Hacked_${suffix}` },
      { email: `hacked.${suffix}@example.com` },
      { password: 'NewPassword123' },
      { passwordHash: '$argon2id$fake' },
      { role: 'ADMIN' },
      { isAdmin: true },
      { createdAt: '2020-01-01T00:00:00.000Z' },
      { updatedAt: '2020-01-01T00:00:00.000Z' },
      { elo: 3000 },
      { wins: 999 },
      { stats: { elo: 3000, wins: 999 } },
      { playerStats: { elo: 3000, wins: 999, losses: 0, draws: 0, totalGames: 999 } },
      { displayName: 'Valid', unexpectedKey: 'nope' },
    ];

    for (const payload of forbiddenPayloads) {
      const res = await fetch(`${baseUrl}/api/users/me`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${userAToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });
      assert.equal(res.status, 400, `Expected 400 for forbidden payload ${JSON.stringify(payload)}`);
      assert.equal(((await res.json()) as ApiErrorResponse).code, ERROR_CODES.VALIDATION_001);
    }

    // Confirm identity & player_stats were NOT modified in PostgreSQL
    const dbCheck = await prisma.user.findUnique({
      where: { id: userAId },
      include: { stats: true },
    });
    assert.ok(dbCheck && dbCheck.stats);
    assert.equal(dbCheck.username, userAUsername);
    assert.equal(dbCheck.email, userAEmail);
    assert.equal(dbCheck.avatarUrl, null);
    assert.equal(dbCheck.stats.elo, 1275);
    assert.equal(dbCheck.stats.wins, 12);
    assert.equal(dbCheck.stats.totalGames, 18);
  });

  it('performs case-insensitive public username lookup for authenticated callers and excludes all sensitive fields', async () => {
    // Unauthenticated request -> 401 AUTH_004 per DEC-12 MVP policy
    const unauthRes = await fetch(`${baseUrl}/api/users/${userAUsername}`);
    assert.equal(unauthRes.status, 401);
    assert.equal(((await unauthRes.json()) as ApiErrorResponse).code, ERROR_CODES.AUTH_004);

    // Authenticated User B looks up User A across lowercase, UPPERCASE, and mixed casing
    for (const variant of [
      userAUsername.toLowerCase(),
      userAUsername.toUpperCase(),
      userAUsername,
    ]) {
      const res = await fetch(`${baseUrl}/api/users/${variant}`, {
        headers: { Authorization: `Bearer ${userBToken}` },
      });
      assert.equal(res.status, 200, `Expected 200 for username variant "${variant}"`);

      const rawText = await res.text();
      assert.ok(!rawText.includes(userAEmail), 'Public profile must never expose email');
      assert.ok(!rawText.includes(userAPassword), 'Public profile must never expose password');
      assert.ok(!rawText.includes('passwordHash'), 'Public profile must never expose passwordHash');
      assert.ok(!rawText.includes('$argon2'), 'Public profile must never expose password hash');
      assert.ok(!rawText.includes('refreshToken'), 'Public profile must never expose refresh tokens');
      assert.ok(!rawText.includes('updatedAt'), 'Public profile must never expose updatedAt');

      const body = JSON.parse(rawText) as PublicProfileDto;
      assert.deepEqual(
        Object.keys(body).sort(),
        ['avatarPreset', 'avatarUrl', 'createdAt', 'displayName', 'id', 'playerStats', 'username']
      );
      assert.equal(body.id, userAId);
      assert.equal(body.username, userAUsername); // original casing preserved!
      assert.equal(body.displayName, 'Nguyễn Hoàng Anh');
      assert.equal(body.avatarPreset, 'amber_chariot');
      assert.equal(body.avatarUrl, null);
      assert.deepEqual(body.playerStats, {
        elo: 1275,
        wins: 12,
        losses: 4,
        draws: 2,
        totalGames: 18,
      });
    }
  });

  it('returns standardized 404 USER_001 for unknown or invalid-format usernames and deleted user PATCH', async () => {
    for (const missing of [`NoSuchPlayer_${suffix}`, 'bad-format!name', 'x']) {
      const res = await fetch(`${baseUrl}/api/users/${encodeURIComponent(missing)}`, {
        headers: { Authorization: `Bearer ${userBToken}` },
      });
      assert.equal(res.status, 404, `Expected 404 for username="${missing}"`);
      assert.equal(((await res.json()) as ApiErrorResponse).code, ERROR_CODES.USER_001);
    }

    // Deleted authenticated user attempting PATCH /api/users/me -> 404 USER_001
    const tempEmail = `delpatch.${suffix}@example.com`;
    const tempUser = `DelP_${suffix}`;
    const reg = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: tempUser, email: tempEmail, password: userAPassword }),
    });
    const tempId = ((await reg.json()) as RegisterResponseDto).user.id;
    const login = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: tempEmail, password: userAPassword }),
    });
    const tempToken = ((await login.json()) as LoginResponseDto).accessToken;

    await prisma.user.delete({ where: { id: tempId } });

    const deletedPatch = await fetch(`${baseUrl}/api/users/me`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${tempToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ displayName: 'Ghost Update' }),
    });
    assert.equal(deletedPatch.status, 404);
    assert.equal(((await deletedPatch.json()) as ApiErrorResponse).code, ERROR_CODES.USER_001);
  });
});

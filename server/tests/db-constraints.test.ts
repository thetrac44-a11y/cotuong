import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { after, before, describe, it } from 'node:test';
import { Prisma, type PrismaClient } from '@prisma/client';
import { DEFAULT_AVATAR_PRESET } from '@xiangqi-social/shared';
import { loadEnv } from '../src/config/env.ts';
import { checkDatabaseHealth, createPrismaClient } from '../src/lib/prisma.ts';

const TEST_DATABASE_URL = loadEnv().databaseUrl;

function isUniqueConstraintError(error: unknown, indexName?: string): boolean {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
    return true;
  }
  const message = error instanceof Error ? error.message : String(error);
  const matchesCode = message.includes('23505') || message.includes('Unique constraint');
  if (!matchesCode) return false;
  return indexName ? message.includes(indexName) : true;
}

describe('AC-M3A-05: PostgreSQL case-insensitive uniqueness and preset constraints', () => {
  let prisma: PrismaClient;
  const runSuffix = crypto.randomBytes(3).toString('hex');
  const createdUserIds: string[] = [];

  before(async () => {
    prisma = createPrismaClient(TEST_DATABASE_URL);
    const healthy = await checkDatabaseHealth(prisma);
    assert.equal(healthy, true, 'PostgreSQL test database must be reachable');
  });

  after(async () => {
    if (createdUserIds.length > 0) {
      await prisma.user.deleteMany({
        where: { id: { in: createdUserIds } },
      });
    }
    await prisma.$disconnect();
  });

  it('rejects case-variant duplicate email via users_email_lower_uidx', async () => {
    const emailLower = `alice_${runSuffix}@example.com`;
    const first = await prisma.user.create({
      data: {
        username: `Alice_${runSuffix}`,
        displayName: `Alice_${runSuffix}`,
        email: emailLower,
        passwordHash: 'placeholder_hash_for_m3a_db_test',
      },
    });
    createdUserIds.push(first.id);

    assert.equal(first.avatarPreset, DEFAULT_AVATAR_PRESET);
    assert.equal(first.avatarUrl, null);

    await assert.rejects(
      () =>
        prisma.user.create({
          data: {
            username: `Alice2_${runSuffix}`,
            displayName: 'Alice Two',
            email: `ALICE_${runSuffix}@EXAMPLE.COM`,
            passwordHash: 'placeholder_hash_for_m3a_db_test',
          },
        }),
      (err: unknown) => isUniqueConstraintError(err, 'users_email_lower_uidx')
    );
  });

  it('preserves original username casing and rejects case-variant duplicates via users_username_lower_uidx', async () => {
    const mixedUsername = `KyThu_${runSuffix}`;
    const created = await prisma.user.create({
      data: {
        username: mixedUsername,
        displayName: 'Kỳ Thủ Kiểm Thử',
        email: `kythu_${runSuffix}@example.com`,
        passwordHash: 'placeholder_hash_for_m3a_db_test',
        stats: { create: {} },
      },
      include: { stats: true },
    });
    createdUserIds.push(created.id);

    assert.equal(created.username, mixedUsername);
    assert.equal(created.stats?.elo, 1000);
    assert.equal(created.stats?.totalGames, 0);

    await assert.rejects(
      () =>
        prisma.user.create({
          data: {
            username: mixedUsername.toLowerCase(),
            displayName: 'Duplicate Case',
            email: `kythu_other_${runSuffix}@example.com`,
            passwordHash: 'placeholder_hash_for_m3a_db_test',
          },
        }),
      (err: unknown) => isUniqueConstraintError(err, 'users_username_lower_uidx')
    );
  });

  it('allows exactly 1 committed row under concurrent case-variant email/username inserts', async () => {
    const emailVariants = [
      `race_${runSuffix}@example.com`,
      `RACE_${runSuffix}@example.com`,
      `Race_${runSuffix}@Example.com`,
      `rAcE_${runSuffix}@EXAMPLE.COM`,
      `race_${runSuffix}@EXAMPLE.com`,
    ];

    const emailResults = await Promise.allSettled(
      emailVariants.map((email, idx) =>
        prisma.user.create({
          data: {
            username: `RE_${runSuffix}_${idx}`,
            displayName: `Race Email ${idx}`,
            email,
            passwordHash: 'placeholder_hash_for_m3a_db_test',
          },
        })
      )
    );

    const emailSuccesses = emailResults.filter((r) => r.status === 'fulfilled');
    const emailFailures = emailResults.filter((r) => r.status === 'rejected');
    for (const s of emailSuccesses) {
      createdUserIds.push(s.value.id);
    }
    assert.equal(emailSuccesses.length, 1);
    assert.equal(emailFailures.length, 4);
    for (const f of emailFailures) {
      assert.equal(isUniqueConstraintError(f.reason, 'users_email_lower_uidx'), true);
    }

    const usernameVariants = [
      `RU_${runSuffix}`,
      `ru_${runSuffix}`,
      `Ru_${runSuffix}`,
      `rU_${runSuffix}`,
      `RU_${runSuffix.toUpperCase()}`,
    ];

    const usernameResults = await Promise.allSettled(
      usernameVariants.map((username, idx) =>
        prisma.user.create({
          data: {
            username,
            displayName: `Race User ${idx}`,
            email: `ru_${runSuffix}_${idx}@example.com`,
            passwordHash: 'placeholder_hash_for_m3a_db_test',
          },
        })
      )
    );

    const usernameSuccesses = usernameResults.filter((r) => r.status === 'fulfilled');
    const usernameFailures = usernameResults.filter((r) => r.status === 'rejected');
    for (const s of usernameSuccesses) {
      createdUserIds.push(s.value.id);
    }
    assert.equal(usernameSuccesses.length, 1);
    assert.equal(usernameFailures.length, 4);
    for (const f of usernameFailures) {
      assert.equal(isUniqueConstraintError(f.reason, 'users_username_lower_uidx'), true);
    }
  });

  it('rejects invalid avatar_preset at the PostgreSQL CHECK constraint layer', async () => {
    await assert.rejects(
      () =>
        prisma.user.create({
          data: {
            username: `BadAv_${runSuffix}`,
            displayName: 'Invalid Avatar User',
            email: `badav_${runSuffix}@example.com`,
            passwordHash: 'placeholder_hash_for_m3a_db_test',
            avatarPreset: 'not_a_valid_preset',
          },
        }),
      (err: unknown) => {
        const msg = err instanceof Error ? err.message : String(err);
        return msg.includes('users_avatar_preset_check') || msg.includes('23514') || msg.includes('check constraint');
      }
    );
  });
});

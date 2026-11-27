import crypto from 'node:crypto';
import type { PrismaClient } from '@prisma/client';
import {
  CONFIG_DEFAULTS,
  DEFAULT_AVATAR_PRESET,
  ERROR_CODES,
  isValidAvatarPreset,
  loginRequestSchema,
  type AvatarPreset,
  type LoginResponseDto,
  type LogoutResponseDto,
  type OwnUserProfileDto,
  type RefreshResponseDto,
} from '@xiangqi-social/shared';
import type { ServerEnv } from '../../config/env.ts';
import { AppError } from '../../lib/app-error.ts';
import { signAccessToken } from '../../lib/jwt.ts';
import { hashPassword, verifyPassword } from '../../lib/password.ts';
import { generateRefreshToken, hashRefreshToken } from '../../lib/refresh-token.ts';

const GENERIC_LOGIN_ERROR_MESSAGE = 'Email hoặc mật khẩu không chính xác.';
const GENERIC_SESSION_ERROR_MESSAGE = 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.';

let dummyHashPromise: Promise<string> | null = null;

function getDummyArgon2Hash(): Promise<string> {
  if (!dummyHashPromise) {
    dummyHashPromise = hashPassword('dummy_timing_equalization_secret_xiangqi');
  }
  return dummyHashPromise;
}

function formatZodFieldErrors(
  issues: readonly { path: (string | number)[]; message: string }[]
): Record<string, string[]> {
  const details: Record<string, string[]> = {};
  for (const issue of issues) {
    const key = issue.path.length > 0 ? issue.path.join('.') : 'body';
    const existing = details[key];
    if (existing) {
      existing.push(issue.message);
    } else {
      details[key] = [issue.message];
    }
  }
  return details;
}

function computeRefreshExpiry(now: Date, ttlDays: number): Date {
  return new Date(now.getTime() + ttlDays * 24 * 60 * 60 * 1000);
}

export interface LoginServiceResult {
  readonly rawRefreshToken: string;
  readonly response: LoginResponseDto;
}

export interface RefreshServiceResult {
  readonly rawRefreshToken: string;
  readonly response: RefreshResponseDto;
}

/**
 * Authenticates a user by email + password, issues a short-lived JWT access token,
 * and persists a new hashed refresh token family in PostgreSQL.
 */
export async function loginUser(
  prisma: PrismaClient,
  env: ServerEnv,
  rawInput: unknown
): Promise<LoginServiceResult> {
  const parsed = loginRequestSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(
      400,
      ERROR_CODES.VALIDATION_001,
      'Dữ liệu đăng nhập không hợp lệ.',
      formatZodFieldErrors(parsed.error.issues)
    );
  }

  const { email, password } = parsed.data;

  // Case-insensitive lookup aligned with users_email_lower_uidx
  const matchedIds = await prisma.$queryRaw<{ id: string }[]>`
    SELECT id FROM users WHERE LOWER(email) = ${email} LIMIT 1
  `;
  const userId = matchedIds[0]?.id;

  const user = userId
    ? await prisma.user.findUnique({
        where: { id: userId },
        include: { stats: true },
      })
    : null;

  if (!user) {
    // Equalize Argon2id work so unknown emails cannot be enumerated via timing
    const dummyHash = await getDummyArgon2Hash();
    await verifyPassword(dummyHash, password);
    throw new AppError(401, ERROR_CODES.AUTH_001, GENERIC_LOGIN_ERROR_MESSAGE);
  }

  const passwordValid = await verifyPassword(user.passwordHash, password);
  if (!passwordValid) {
    throw new AppError(401, ERROR_CODES.AUTH_001, GENERIC_LOGIN_ERROR_MESSAGE);
  }

  const now = new Date();
  const familyId = crypto.randomUUID();
  const { rawToken, tokenHash } = generateRefreshToken();
  const expiresAt = computeRefreshExpiry(now, env.refreshTokenTtlDays);

  await prisma.refreshToken.create({
    data: {
      userId: user.id,
      familyId,
      tokenHash,
      expiresAt,
    },
  });

  const { token: accessToken, expiresInSeconds } = signAccessToken(
    { userId: user.id, username: user.username },
    env
  );

  const avatarPreset: AvatarPreset = isValidAvatarPreset(user.avatarPreset)
    ? user.avatarPreset
    : DEFAULT_AVATAR_PRESET;

  const userDto: OwnUserProfileDto = {
    id: user.id,
    username: user.username,
    displayName: user.displayName,
    email: user.email,
    avatarPreset,
    avatarUrl: user.avatarUrl,
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
    stats: user.stats
      ? {
          elo: user.stats.elo,
          wins: user.stats.wins,
          losses: user.stats.losses,
          draws: user.stats.draws,
          totalGames: user.stats.totalGames,
        }
      : {
          elo: CONFIG_DEFAULTS.INITIAL_ELO,
          wins: 0,
          losses: 0,
          draws: 0,
          totalGames: 0,
        },
  };

  return {
    rawRefreshToken: rawToken,
    response: {
      accessToken,
      expiresInSeconds,
      user: userDto,
    },
  };
}

/**
 * Atomically rotates an active refresh token and issues a new short-lived access JWT.
 * - Rejects missing, unknown, expired, or revoked tokens with 401 AUTH_004.
 * - Detects reuse of already-rotated/revoked tokens (sequential or concurrent race)
 *   and durably revokes the entire affected token family before rejecting with 401 AUTH_004.
 */
export async function refreshUserSession(
  prisma: PrismaClient,
  env: ServerEnv,
  rawRefreshToken: unknown
): Promise<RefreshServiceResult> {
  if (typeof rawRefreshToken !== 'string' || rawRefreshToken.trim().length < 20) {
    throw new AppError(401, ERROR_CODES.AUTH_004, GENERIC_SESSION_ERROR_MESSAGE);
  }

  const incomingHash = hashRefreshToken(rawRefreshToken);
  const now = new Date();
  const nextExpiresAt = computeRefreshExpiry(now, env.refreshTokenTtlDays);
  const replacementId = crypto.randomUUID();
  const { rawToken: nextRawToken, tokenHash: nextTokenHash } = generateRefreshToken();

  type RotationTxOutcome =
    | { readonly status: 'ROTATED'; readonly userId: string; readonly username: string }
    | { readonly status: 'INVALID' | 'EXPIRED' | 'REUSE_REVOKED' };

  const outcome: RotationTxOutcome = await prisma.$transaction(async (tx) => {
    const existing = await tx.refreshToken.findUnique({
      where: { tokenHash: incomingHash },
      include: {
        user: {
          select: {
            id: true,
            username: true,
          },
        },
      },
    });

    if (!existing) {
      return { status: 'INVALID' };
    }

    // Reuse of an already-rotated or already-revoked token -> revoke entire token family
    if (existing.revokedAt !== null) {
      await tx.refreshToken.updateMany({
        where: {
          familyId: existing.familyId,
          revokedAt: null,
        },
        data: {
          revokedAt: now,
        },
      });
      return { status: 'REUSE_REVOKED' };
    }

    if (existing.expiresAt <= now) {
      await tx.refreshToken.updateMany({
        where: {
          id: existing.id,
          revokedAt: null,
        },
        data: {
          revokedAt: now,
        },
      });
      return { status: 'EXPIRED' };
    }

    // Atomic single-winner claim: PostgreSQL row lock ensures at most one concurrent caller wins
    const claimed = await tx.refreshToken.updateMany({
      where: {
        id: existing.id,
        revokedAt: null,
        expiresAt: { gt: now },
      },
      data: {
        revokedAt: now,
        replacedByTokenId: replacementId,
      },
    });

    if (claimed.count !== 1) {
      // Concurrent race on the same refresh token -> revoke entire family for replay safety
      await tx.refreshToken.updateMany({
        where: {
          familyId: existing.familyId,
          revokedAt: null,
        },
        data: {
          revokedAt: now,
        },
      });
      return { status: 'REUSE_REVOKED' };
    }

    await tx.refreshToken.create({
      data: {
        id: replacementId,
        userId: existing.userId,
        familyId: existing.familyId,
        tokenHash: nextTokenHash,
        expiresAt: nextExpiresAt,
      },
    });

    return {
      status: 'ROTATED',
      userId: existing.user.id,
      username: existing.user.username,
    };
  });

  if (outcome.status !== 'ROTATED') {
    throw new AppError(401, ERROR_CODES.AUTH_004, GENERIC_SESSION_ERROR_MESSAGE);
  }

  const { token: accessToken, expiresInSeconds } = signAccessToken(
    { userId: outcome.userId, username: outcome.username },
    env
  );

  return {
    rawRefreshToken: nextRawToken,
    response: {
      accessToken,
      expiresInSeconds,
    },
  };
}

/**
 * Revokes the current refresh token in PostgreSQL (if present).
 * Safe and idempotent across repeated logout calls or missing/invalid cookies.
 */
export async function logoutUserSession(
  prisma: PrismaClient,
  rawRefreshToken: unknown
): Promise<LogoutResponseDto> {
  if (typeof rawRefreshToken === 'string' && rawRefreshToken.trim().length > 0) {
    const tokenHash = hashRefreshToken(rawRefreshToken);
    await prisma.refreshToken.updateMany({
      where: {
        tokenHash,
        revokedAt: null,
      },
      data: {
        revokedAt: new Date(),
      },
    });
  }

  return {
    success: true,
    message: 'Đăng xuất thành công.',
  };
}

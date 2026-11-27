import { Prisma, type PrismaClient } from '@prisma/client';
import {
  CONFIG_DEFAULTS,
  DEFAULT_AVATAR_PRESET,
  ERROR_CODES,
  isValidAvatarPreset,
  registerRequestSchema,
  type AvatarPreset,
  type OwnUserProfileDto,
  type RegisterResponseDto,
} from '@xiangqi-social/shared';
import { AppError } from '../../lib/app-error.ts';
import { hashPassword } from '../../lib/password.ts';

function formatZodFieldErrors(issues: readonly { path: (string | number)[]; message: string }[]): Record<string, string[]> {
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

function isUniqueConstraintError(error: unknown): boolean {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
    return true;
  }
  const rawMessage = error instanceof Error ? error.message : String(error);
  return rawMessage.includes('23505') || rawMessage.includes('Unique constraint');
}

function classifyDuplicateUserConstraint(error: unknown): 'EMAIL' | 'USERNAME' | null {
  if (!isUniqueConstraintError(error)) {
    return null;
  }

  const rawMessage = error instanceof Error ? error.message : String(error);
  let targetText = rawMessage;
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.meta) {
    targetText = `${JSON.stringify(error.meta)} ${rawMessage}`;
  }

  const lowerTarget = targetText.toLowerCase();
  if (
    lowerTarget.includes('users_email_lower_uidx') ||
    lowerTarget.includes('lower(email') ||
    lowerTarget.includes('"email"')
  ) {
    return 'EMAIL';
  }
  if (
    lowerTarget.includes('users_username_lower_uidx') ||
    lowerTarget.includes('lower(username') ||
    lowerTarget.includes('"username"')
  ) {
    return 'USERNAME';
  }

  return null;
}

async function resolveDuplicateUserField(
  prisma: PrismaClient,
  error: unknown,
  normalizedEmail: string,
  username: string
): Promise<'EMAIL' | 'USERNAME' | null> {
  if (!isUniqueConstraintError(error)) {
    return null;
  }

  const classified = classifyDuplicateUserConstraint(error);
  if (classified) {
    return classified;
  }

  // Fallback disambiguation if a future Prisma driver omits the functional index target in P2002 meta
  const existingEmail = await prisma.$queryRaw<{ id: string }[]>`
    SELECT id FROM users WHERE LOWER(email) = ${normalizedEmail} LIMIT 1
  `;
  if (existingEmail.length > 0) {
    return 'EMAIL';
  }

  const existingUsername = await prisma.$queryRaw<{ id: string }[]>`
    SELECT id FROM users WHERE LOWER(username) = LOWER(${username}) LIMIT 1
  `;
  if (existingUsername.length > 0) {
    return 'USERNAME';
  }

  return null;
}

/**
 * Registers a new Xiangqi Social user account atomically with initial player_stats (elo = 1000).
 * - Email is normalized via trim + lowercase.
 * - Username preserves original casing while PostgreSQL enforces case-insensitive uniqueness.
 * - Password is hashed with Argon2id prior to opening the DB transaction.
 * - Never returns passwordHash or internal database errors.
 */
export async function registerUser(
  prisma: PrismaClient,
  rawInput: unknown
): Promise<RegisterResponseDto> {
  const parsed = registerRequestSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(
      400,
      ERROR_CODES.VALIDATION_001,
      'Dữ liệu đăng ký không hợp lệ.',
      formatZodFieldErrors(parsed.error.issues)
    );
  }

  const { username, email, password } = parsed.data;
  const passwordHash = await hashPassword(password);

  try {
    const created = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          username,
          displayName: username,
          email,
          passwordHash,
          avatarPreset: DEFAULT_AVATAR_PRESET,
          avatarUrl: null,
        },
        select: {
          id: true,
          username: true,
          displayName: true,
          email: true,
          avatarPreset: true,
          avatarUrl: true,
          createdAt: true,
          updatedAt: true,
        },
      });

      const stats = await tx.playerStats.create({
        data: {
          userId: user.id,
          elo: CONFIG_DEFAULTS.INITIAL_ELO,
          wins: 0,
          losses: 0,
          draws: 0,
          totalGames: 0,
        },
        select: {
          elo: true,
          wins: true,
          losses: true,
          draws: true,
          totalGames: true,
        },
      });

      return { user, stats };
    });

    const avatarPreset: AvatarPreset = isValidAvatarPreset(created.user.avatarPreset)
      ? created.user.avatarPreset
      : DEFAULT_AVATAR_PRESET;

    const userDto: OwnUserProfileDto = {
      id: created.user.id,
      username: created.user.username,
      displayName: created.user.displayName,
      email: created.user.email,
      avatarPreset,
      avatarUrl: created.user.avatarUrl,
      createdAt: created.user.createdAt.toISOString(),
      updatedAt: created.user.updatedAt.toISOString(),
      stats: {
        elo: created.stats.elo,
        wins: created.stats.wins,
        losses: created.stats.losses,
        draws: created.stats.draws,
        totalGames: created.stats.totalGames,
      },
    };

    return { user: userDto };
  } catch (error) {
    const duplicateField = await resolveDuplicateUserField(prisma, error, email, username);
    if (duplicateField === 'EMAIL') {
      throw new AppError(409, ERROR_CODES.AUTH_002, 'Email đã được sử dụng.');
    }
    if (duplicateField === 'USERNAME') {
      throw new AppError(409, ERROR_CODES.AUTH_003, 'Tên tài khoản đã tồn tại.');
    }

    // Never expose raw PostgreSQL / Prisma errors or stack traces to API callers
    throw new AppError(
      500,
      ERROR_CODES.NETWORK_001,
      'Không thể tạo tài khoản lúc này. Vui lòng thử lại sau.'
    );
  }
}

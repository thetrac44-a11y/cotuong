import { Prisma, type PrismaClient } from '@prisma/client';
import {
  CONFIG_DEFAULTS,
  DEFAULT_AVATAR_PRESET,
  ERROR_CODES,
  isValidAvatarPreset,
  updateProfileRequestSchema,
  usernameParamSchema,
  type AvatarPreset,
  type CurrentUserDto,
  type PublicProfileDto,
} from '@xiangqi-social/shared';
import { AppError } from '../../lib/app-error.ts';

const PROFILE_USER_SELECT = {
  id: true,
  username: true,
  displayName: true,
  avatarPreset: true,
  avatarUrl: true,
  createdAt: true,
  stats: {
    select: {
      elo: true,
      wins: true,
      losses: true,
      draws: true,
      totalGames: true,
    },
  },
} as const;

type SelectedProfileRow = {
  readonly id: string;
  readonly username: string;
  readonly displayName: string;
  readonly avatarPreset: string;
  readonly avatarUrl: string | null;
  readonly createdAt: Date;
  readonly stats: {
    readonly elo: number;
    readonly wins: number;
    readonly losses: number;
    readonly draws: number;
    readonly totalGames: number;
  } | null;
};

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

function mapCurrentUserDto(user: SelectedProfileRow): CurrentUserDto {
  const avatarPreset: AvatarPreset = isValidAvatarPreset(user.avatarPreset)
    ? user.avatarPreset
    : DEFAULT_AVATAR_PRESET;

  return {
    id: user.id,
    username: user.username,
    displayName: user.displayName,
    avatarPreset,
    avatarUrl: user.avatarUrl,
    createdAt: user.createdAt.toISOString(),
    playerStats: user.stats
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
}

function mapPublicProfileDto(user: SelectedProfileRow): PublicProfileDto {
  const mapped = mapCurrentUserDto(user);
  return {
    id: mapped.id,
    username: mapped.username,
    displayName: mapped.displayName,
    avatarPreset: mapped.avatarPreset,
    avatarUrl: mapped.avatarUrl,
    createdAt: mapped.createdAt,
    playerStats: mapped.playerStats,
  };
}

/**
 * Loads the authenticated current user and associated player_stats from PostgreSQL (M3B.3.1).
 * Selects only safe intended fields (never passwordHash, refresh tokens, or internal data).
 */
export async function getCurrentUser(
  prisma: PrismaClient,
  userId: string
): Promise<CurrentUserDto> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: PROFILE_USER_SELECT,
  });

  if (!user) {
    throw new AppError(404, ERROR_CODES.USER_001, 'Không tìm thấy tài khoản người dùng.');
  }

  return mapCurrentUserDto(user);
}

/**
 * Updates only explicitly allowed profile fields (displayName, avatarPreset, or avatarUrl: null)
 * for the authenticated user (M3B.3.2 / DEC-12).
 */
export async function updateCurrentUserProfile(
  prisma: PrismaClient,
  userId: string,
  rawInput: unknown
): Promise<CurrentUserDto> {
  const parsed = updateProfileRequestSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(
      400,
      ERROR_CODES.VALIDATION_001,
      'Dữ liệu cập nhật hồ sơ không hợp lệ.',
      formatZodFieldErrors(parsed.error.issues)
    );
  }

  const updateData: {
    displayName?: string;
    avatarPreset?: AvatarPreset;
    avatarUrl?: null;
  } = {};

  if (parsed.data.displayName !== undefined) {
    updateData.displayName = parsed.data.displayName;
  }
  if (parsed.data.avatarPreset !== undefined) {
    updateData.avatarPreset = parsed.data.avatarPreset;
  }
  if (parsed.data.avatarUrl !== undefined) {
    updateData.avatarUrl = null;
  }

  try {
    const updated = await prisma.user.update({
      where: { id: userId },
      data: updateData,
      select: PROFILE_USER_SELECT,
    });

    return mapCurrentUserDto(updated);
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
      throw new AppError(404, ERROR_CODES.USER_001, 'Không tìm thấy tài khoản người dùng.');
    }
    throw new AppError(
      500,
      ERROR_CODES.NETWORK_001,
      'Không thể cập nhật hồ sơ lúc này. Vui lòng thử lại sau.'
    );
  }
}

/**
 * Looks up a player's public profile by username (case-insensitive via LOWER(username)).
 * Never selects or returns email, passwordHash, refresh tokens, or internal account fields.
 */
export async function getPublicProfileByUsername(
  prisma: PrismaClient,
  rawUsername: unknown
): Promise<PublicProfileDto> {
  const parsed = usernameParamSchema.safeParse(rawUsername);
  if (!parsed.success) {
    throw new AppError(404, ERROR_CODES.USER_001, 'Không tìm thấy người chơi.');
  }

  const matched = await prisma.$queryRaw<{ id: string }[]>`
    SELECT id FROM users WHERE LOWER(username) = LOWER(${parsed.data}) LIMIT 1
  `;
  const targetUserId = matched[0]?.id;
  if (!targetUserId) {
    throw new AppError(404, ERROR_CODES.USER_001, 'Không tìm thấy người chơi.');
  }

  const user = await prisma.user.findUnique({
    where: { id: targetUserId },
    select: PROFILE_USER_SELECT,
  });

  if (!user) {
    throw new AppError(404, ERROR_CODES.USER_001, 'Không tìm thấy người chơi.');
  }

  return mapPublicProfileDto(user);
}

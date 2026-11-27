import { z } from 'zod';
import { avatarPresetSchema, type AvatarPreset } from './avatar-presets.ts';
import { CONFIG_DEFAULTS } from './config-defaults.ts';

export interface HealthResponse {
  readonly status: 'ok' | 'error';
  readonly database: 'connected' | 'disconnected';
  readonly timestamp: string;
}

export interface PlayerStatsDto {
  readonly elo: number;
  readonly wins: number;
  readonly losses: number;
  readonly draws: number;
  readonly totalGames: number;
}

export interface PublicUserProfileDto {
  readonly id: string;
  readonly username: string;
  readonly displayName: string;
  readonly avatarPreset: AvatarPreset;
  readonly avatarUrl: string | null;
  readonly createdAt: string;
  readonly stats: PlayerStatsDto;
}

export interface OwnUserProfileDto extends PublicUserProfileDto {
  readonly email: string;
  readonly updatedAt: string;
}

/**
 * Safe current-user DTO returned by GET /api/users/me and PATCH /api/users/me (M3B.3.1–M3B.3.2).
 * Contains only intended account/profile fields and playerStats.
 */
export interface CurrentUserDto {
  readonly id: string;
  readonly username: string;
  readonly displayName: string;
  readonly avatarPreset: AvatarPreset;
  readonly avatarUrl: string | null;
  readonly createdAt: string;
  readonly playerStats: PlayerStatsDto;
}

/**
 * Public profile DTO returned by GET /api/users/:username (M3B.3.2).
 * Documented and typed separately from CurrentUserDto so private account fields
 * can never accidentally leak into public profile responses.
 */
export interface PublicProfileDto {
  readonly id: string;
  readonly username: string;
  readonly displayName: string;
  readonly avatarPreset: AvatarPreset;
  readonly avatarUrl: string | null;
  readonly createdAt: string;
  readonly playerStats: PlayerStatsDto;
}

export interface RegisterResponseDto {
  readonly user: OwnUserProfileDto;
}

export interface LoginResponseDto {
  readonly accessToken: string;
  readonly expiresInSeconds: number;
  readonly user: OwnUserProfileDto;
}

export interface RefreshResponseDto {
  readonly accessToken: string;
  readonly expiresInSeconds: number;
}

export interface LogoutResponseDto {
  readonly success: true;
  readonly message: string;
}

const CONTROL_CHARS_REGEX = /[\u0000-\u001F\u007F]/;

export const usernameSchema = z
  .string()
  .trim()
  .min(
    CONFIG_DEFAULTS.USERNAME_MIN_LENGTH,
    `Username must be at least ${CONFIG_DEFAULTS.USERNAME_MIN_LENGTH} characters`
  )
  .max(
    CONFIG_DEFAULTS.USERNAME_MAX_LENGTH,
    `Username must be at most ${CONFIG_DEFAULTS.USERNAME_MAX_LENGTH} characters`
  )
  .regex(
    CONFIG_DEFAULTS.USERNAME_PATTERN,
    'Username may only contain letters, numbers, and underscores'
  );

export const emailSchema = z
  .string()
  .trim()
  .max(255, 'Email must be at most 255 characters')
  .email('Invalid email format')
  .transform((value) => value.toLowerCase());

export const passwordSchema = z
  .string()
  .min(
    CONFIG_DEFAULTS.PASSWORD_MIN_LENGTH,
    `Password must be at least ${CONFIG_DEFAULTS.PASSWORD_MIN_LENGTH} characters`
  )
  .max(
    CONFIG_DEFAULTS.PASSWORD_MAX_LENGTH,
    `Password must be at most ${CONFIG_DEFAULTS.PASSWORD_MAX_LENGTH} characters`
  );

/**
 * Shared Zod contract for POST /api/auth/register (DEC-06 / M3B.1).
 * - Normalizes email via trim + lowercase.
 * - Preserves original username casing after trim.
 * - Enforces password length 8..128.
 * - Strictly rejects unknown or privileged fields.
 */
export const registerRequestSchema = z
  .object({
    username: usernameSchema,
    email: emailSchema,
    password: passwordSchema,
    confirmPassword: z.string().optional(),
  })
  .strict()
  .refine(
    (data) => data.confirmPassword === undefined || data.confirmPassword === data.password,
    {
      path: ['confirmPassword'],
      message: 'Confirm password must match password',
    }
  );

export type RegisterRequestInput = z.input<typeof registerRequestSchema>;
export type RegisterRequestDto = z.infer<typeof registerRequestSchema>;

/**
 * Shared Zod contract for POST /api/auth/login (DEC-06 / M3B.2).
 * - Normalizes email identically to registration (trim + lowercase).
 * - Rejects unknown fields strictly.
 */
export const loginRequestSchema = z
  .object({
    email: emailSchema,
    password: z
      .string()
      .min(1, 'Password is required')
      .max(
        CONFIG_DEFAULTS.PASSWORD_MAX_LENGTH,
        `Password must be at most ${CONFIG_DEFAULTS.PASSWORD_MAX_LENGTH} characters`
      ),
  })
  .strict();

export type LoginRequestInput = z.input<typeof loginRequestSchema>;
export type LoginRequestDto = z.infer<typeof loginRequestSchema>;

export const displayNameSchema = z
  .string()
  .trim()
  .min(CONFIG_DEFAULTS.DISPLAY_NAME_MIN_LENGTH)
  .max(CONFIG_DEFAULTS.DISPLAY_NAME_MAX_LENGTH)
  .refine((val) => !CONTROL_CHARS_REGEX.test(val), {
    message: 'Display name must not contain control characters',
  });

export const usernameParamSchema = usernameSchema;

/**
 * Strict allowlist for PATCH /api/users/me (DEC-12 / P0.2 / M3B.3.2).
 * - Allows displayName (1..30 trimmed) and avatarPreset (5 validated presets).
 * - Under strict MVP policy, avatarUrl may only be null (any non-null URL/string is rejected with 400).
 * - Rejects username, email, password, id, role, elo, stats/playerStats, and any unknown fields.
 */
export const updateProfileRequestSchema = z
  .object({
    displayName: displayNameSchema.optional(),
    avatarPreset: avatarPresetSchema.optional(),
    avatarUrl: z
      .null({
        invalid_type_error: 'Custom avatarUrl is not enabled in MVP; only null is permitted',
      })
      .optional(),
  })
  .strict()
  .refine(
    (data) =>
      data.displayName !== undefined ||
      data.avatarPreset !== undefined ||
      data.avatarUrl !== undefined,
    {
      message: 'At least one editable profile field (displayName, avatarPreset, or avatarUrl: null) is required',
    }
  );

export type UpdateProfileRequestDto = z.infer<typeof updateProfileRequestSchema>;

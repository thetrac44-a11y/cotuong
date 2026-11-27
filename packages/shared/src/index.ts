export {
  ERROR_CODES,
  type ApiErrorResponse,
  type ErrorCode,
} from './error-codes.ts';

export {
  AVATAR_PRESET_IDS,
  AVATAR_PRESET_LIST,
  AVATAR_PRESET_METADATA,
  DEFAULT_AVATAR_PRESET,
  avatarPresetSchema,
  isValidAvatarPreset,
  type AvatarPreset,
  type AvatarPresetMetadata,
  type AvatarTone,
} from './avatar-presets.ts';

export { CONFIG_DEFAULTS } from './config-defaults.ts';

export {
  displayNameSchema,
  emailSchema,
  loginRequestSchema,
  passwordSchema,
  registerRequestSchema,
  updateProfileRequestSchema,
  usernameParamSchema,
  usernameSchema,
  type CurrentUserDto,
  type HealthResponse,
  type LoginRequestDto,
  type LoginRequestInput,
  type LoginResponseDto,
  type LogoutResponseDto,
  type OwnUserProfileDto,
  type PlayerStatsDto,
  type PublicProfileDto,
  type PublicUserProfileDto,
  type RefreshResponseDto,
  type RegisterRequestDto,
  type RegisterRequestInput,
  type RegisterResponseDto,
  type UpdateProfileRequestDto,
} from './api-contracts.ts';

export type {
  BoardCoordPayload,
  ClientToServerEvents,
  GameMode,
  HostColorPreference,
  PlayerSide,
  ServerToClientEvents,
} from './socket-events.ts';

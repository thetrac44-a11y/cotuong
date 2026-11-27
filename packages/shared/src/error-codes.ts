export const ERROR_CODES = {
  AUTH_001: 'AUTH_001',
  AUTH_002: 'AUTH_002',
  AUTH_003: 'AUTH_003',
  AUTH_004: 'AUTH_004',
  USER_001: 'USER_001',
  VALIDATION_001: 'VALIDATION_001',
  ROOM_001: 'ROOM_001',
  ROOM_002: 'ROOM_002',
  ROOM_003: 'ROOM_003',
  GAME_001: 'GAME_001',
  GAME_002: 'GAME_002',
  GAME_003: 'GAME_003',
  MATCH_001: 'MATCH_001',
  VOICE_001: 'VOICE_001',
  VOICE_002: 'VOICE_002',
  NETWORK_001: 'NETWORK_001',
  NETWORK_002: 'NETWORK_002',
} as const;

export type ErrorCode = (typeof ERROR_CODES)[keyof typeof ERROR_CODES];

export interface ApiErrorResponse {
  readonly code: ErrorCode;
  readonly message: string;
  readonly details?: Readonly<Record<string, readonly string[]>>;
}

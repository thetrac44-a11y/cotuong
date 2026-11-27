import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  AVATAR_PRESET_IDS,
  AVATAR_PRESET_METADATA,
  CONFIG_DEFAULTS,
  DEFAULT_AVATAR_PRESET,
  ERROR_CODES,
  avatarPresetSchema,
  isValidAvatarPreset,
  loginRequestSchema,
  registerRequestSchema,
  updateProfileRequestSchema,
} from '../dist/index.js';

describe('@xiangqi-social/shared compiled ESM contracts', () => {
  it('exports standardized error codes and defaults', () => {
    assert.equal(ERROR_CODES.AUTH_001, 'AUTH_001');
    assert.equal(ERROR_CODES.AUTH_003, 'AUTH_003');
    assert.equal(ERROR_CODES.USER_001, 'USER_001');
    assert.equal(ERROR_CODES.VALIDATION_001, 'VALIDATION_001');
    assert.equal(CONFIG_DEFAULTS.INITIAL_ELO, 1000);
    assert.equal(CONFIG_DEFAULTS.DISPLAY_NAME_MAX_LENGTH, 30);
  });

  it('validates the 5 canonical avatar presets and metadata', () => {
    assert.deepEqual(AVATAR_PRESET_IDS, [
      'red_general',
      'black_general',
      'gold_cannon',
      'jade_horse',
      'amber_chariot',
    ]);
    assert.equal(DEFAULT_AVATAR_PRESET, 'red_general');
    assert.equal(AVATAR_PRESET_METADATA.red_general.code, '帥');
    assert.equal(AVATAR_PRESET_METADATA.red_general.tone, 'crimson');
    assert.equal(isValidAvatarPreset('jade_horse'), true);
    assert.equal(isValidAvatarPreset('invalid_preset'), false);
    assert.equal(avatarPresetSchema.safeParse('amber_chariot').success, true);
    assert.equal(avatarPresetSchema.safeParse('https://evil.example/a.png').success, false);
  });

  it('enforces strict Profile PATCH allowlist (rejects username/email/password/avatarUrl/stats)', () => {
    assert.equal(
      updateProfileRequestSchema.safeParse({ displayName: 'Kỳ Thủ Mới', avatarPreset: 'gold_cannon' })
        .success,
      true
    );
    assert.equal(updateProfileRequestSchema.safeParse({ avatarUrl: null }).success, true);
    assert.equal(updateProfileRequestSchema.safeParse({}).success, false);
    assert.equal(updateProfileRequestSchema.safeParse({ displayName: '   ' }).success, false);
    assert.equal(
      updateProfileRequestSchema.safeParse({ displayName: 'a'.repeat(31) }).success,
      false
    );
    assert.equal(
      updateProfileRequestSchema.safeParse({ username: 'hacked_name' }).success,
      false
    );
    assert.equal(
      updateProfileRequestSchema.safeParse({ email: 'new@example.com' }).success,
      false
    );
    assert.equal(
      updateProfileRequestSchema.safeParse({ avatarUrl: 'https://example.com/x.png' }).success,
      false
    );
    assert.equal(
      updateProfileRequestSchema.safeParse({ avatarUrl: 'red_general' }).success,
      false
    );
    assert.equal(updateProfileRequestSchema.safeParse({ elo: 9999 }).success, false);
    assert.equal(
      updateProfileRequestSchema.safeParse({ playerStats: { elo: 9999 } }).success,
      false
    );
  });

  it('validates registerRequestSchema normalization, bounds, and strictness', () => {
    const valid = registerRequestSchema.safeParse({
      username: '  KyThu_2026  ',
      email: '  Player.One@Example.COM  ',
      password: 'Password123',
      confirmPassword: 'Password123',
    });
    assert.equal(valid.success, true);
    if (valid.success) {
      assert.equal(valid.data.username, 'KyThu_2026');
      assert.equal(valid.data.email, 'player.one@example.com');
    }

    assert.equal(
      registerRequestSchema.safeParse({
        username: 'ab',
        email: 'ok@example.com',
        password: 'Password123',
      }).success,
      false
    );
    assert.equal(
      registerRequestSchema.safeParse({
        username: 'valid_user',
        email: 'not-an-email',
        password: 'Password123',
      }).success,
      false
    );
    assert.equal(
      registerRequestSchema.safeParse({
        username: 'valid_user',
        email: 'ok@example.com',
        password: '7_chars',
      }).success,
      false
    );
    assert.equal(
      registerRequestSchema.safeParse({
        username: 'valid_user',
        email: 'ok@example.com',
        password: 'a'.repeat(129),
      }).success,
      false
    );
    assert.equal(
      registerRequestSchema.safeParse({
        username: 'valid_user',
        email: 'ok@example.com',
        password: 'Password123',
        confirmPassword: 'DifferentPassword',
      }).success,
      false
    );
    assert.equal(
      registerRequestSchema.safeParse({
        username: 'valid_user',
        email: 'ok@example.com',
        password: 'Password123',
        role: 'ADMIN',
      }).success,
      false
    );
  });

  it('validates loginRequestSchema email normalization, password bounds, and strictness', () => {
    const valid = loginRequestSchema.safeParse({
      email: '  Player.One@Example.COM  ',
      password: 'Password123',
    });
    assert.equal(valid.success, true);
    if (valid.success) {
      assert.equal(valid.data.email, 'player.one@example.com');
    }

    assert.equal(loginRequestSchema.safeParse({ email: 'bad', password: 'Password123' }).success, false);
    assert.equal(loginRequestSchema.safeParse({ email: 'ok@example.com', password: '' }).success, false);
    assert.equal(
      loginRequestSchema.safeParse({ email: 'ok@example.com', password: 'x'.repeat(129) }).success,
      false
    );
    assert.equal(
      loginRequestSchema.safeParse({
        email: 'ok@example.com',
        password: 'Password123',
        rememberMe: true,
      }).success,
      false
    );
  });
});

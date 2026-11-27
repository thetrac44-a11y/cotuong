import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  AVATAR_PRESET_IDS,
  AVATAR_PRESET_METADATA,
  CONFIG_DEFAULTS,
  ERROR_CODES,
  type HealthResponse,
} from '@xiangqi-social/shared';

describe('client workspace import of @xiangqi-social/shared', () => {
  it('resolves compiled shared exports and types cleanly', () => {
    assert.equal(ERROR_CODES.GAME_002, 'GAME_002');
    assert.equal(AVATAR_PRESET_IDS.length, 5);
    assert.equal(AVATAR_PRESET_METADATA.red_general.label, 'Tướng Đỏ');
    assert.equal(CONFIG_DEFAULTS.ROOM_CODE_LENGTH, 6);

    const sampleHealth: HealthResponse = {
      status: 'ok',
      database: 'connected',
      timestamp: new Date().toISOString(),
    };
    assert.equal(sampleHealth.status, 'ok');
  });
});

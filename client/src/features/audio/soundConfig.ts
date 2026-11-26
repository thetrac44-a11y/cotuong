export type SoundEventName =
  | 'piece_select'
  | 'piece_move'
  | 'piece_capture'
  | 'check'
  | 'checkmate_win'
  | 'checkmate_lose'
  | 'invalid_move';

export type SoundAssetStatus = 'authentic' | 'wooden_composite' | 'temporary_placeholder';

export interface SoundAssetDefinition {
  readonly event: SoundEventName;
  /** Public URL under `/sounds/` when a local audio file is installed, or null if missing */
  readonly src: string | null;
  /** Drop-in path under `client/public/sounds/` */
  readonly expectedPath: string;
  /** Explicit provenance flag so derived or placeholder assets are never misrepresented */
  readonly status: SoundAssetStatus;
  /** Relative gain (0..1) applied on top of event volume */
  readonly gain: number;
  readonly description: string;
}

export type SoundAssetMap = Record<SoundEventName, SoundAssetDefinition>;

/**
 * Dedicated localStorage key for game SFX settings.
 * Kept strictly separate from any future WebRTC voice chat volume/mute state.
 */
export const SOUND_SETTINGS_STORAGE_KEY = 'xiangqi-social:sfx-settings:v1';

export const DEFAULT_SOUND_SETTINGS = {
  enabled: true,
  volume: 0.8,
  /** Independent volume control for check notifications (still respects global `enabled` mute) */
  checkVolume: 0.85,
} as const;

/**
 * Timing constants synchronized with the 420ms Lift -> Move -> Land animation
 * in client/src/styles/index.css and client/src/features/game/useBoardAnimations.ts.
 *
 * Touchdown in @keyframes xiangqi-piece-flight occurs at 88% (~370ms).
 * Starting touchdown playback at ~325ms aligns wooden placement/capture with visual landing,
 * while giving crisp acoustic separation before multi-impact check or checkmate sequences.
 */
export const MOVE_TOUCHDOWN_SOUND_DELAY_MS = 325;
export const CHECK_AFTER_TOUCHDOWN_DELAY_MS = 185;
export const CHECKMATE_AFTER_TOUCHDOWN_DELAY_MS = 230;

/**
 * Configurable Xiangqi sound asset manifest stored locally under `client/public/sounds/`.
 *
 * Direct recorded wooden Xiangqi assets from user-supplied `xq-sounds/xq-sounds/`:
 *   - `move.mp3`    -> `client/public/sounds/piece-move.mp3`
 *   - `capture.mp3` -> `client/public/sounds/piece-capture.mp3`
 *
 * Physical wooden multi-impact composites derived strictly from those real wooden Xiangqi
 * recordings (`xq-sounds/move.mp3` & `capture.mp3`) with natural wooden-room convolution
 * (ZERO Web Audio oscillators, ZERO sine waves, ZERO gongs, ZERO speech):
 *   - `client/public/sounds/check.mp3`          (~0.98s: solid wooden knock -> sharper wooden clack)
 *   - `client/public/sounds/checkmate-win.mp3`  (~1.80s: firm knock -> lighter clack -> deeper decisive impact)
 *   - `client/public/sounds/checkmate-lose.mp3` (~1.76s: firm knock -> softer clack -> deeper subdued impact)
 *
 * Note: No separate standalone studio check/checkmate recordings existed in `xq-sounds/`;
 * replace `/sounds/check.mp3` or `/sounds/checkmate-*.mp3` anytime if standalone recordings are added.
 */
export const DEFAULT_SOUND_ASSETS: SoundAssetMap = {
  piece_select: {
    event: 'piece_select',
    src: null,
    expectedPath: '/sounds/piece-select.mp3',
    status: 'temporary_placeholder',
    gain: 0.42,
    description: 'TEMPORARY PLACEHOLDER — subtle wooden selection click (standalone asset missing)',
  },
  piece_move: {
    event: 'piece_move',
    src: '/sounds/piece-move.mp3',
    expectedPath: '/sounds/piece-move.mp3',
    status: 'authentic',
    gain: 0.92,
    description: 'Real recorded wooden Xiangqi piece placement (from xq-sounds/move.mp3)',
  },
  piece_capture: {
    event: 'piece_capture',
    src: '/sounds/piece-capture.mp3',
    expectedPath: '/sounds/piece-capture.mp3',
    status: 'authentic',
    gain: 1.0,
    description: 'Real recorded wooden Xiangqi capture collision (from xq-sounds/capture.mp3)',
  },
  check: {
    event: 'check',
    src: '/sounds/check.mp3',
    expectedPath: '/sounds/check.mp3',
    status: 'wooden_composite',
    gain: 0.9,
    description:
      'Two-part physical wooden knock + sharper wooden clack (~0.98s), composed strictly from real recorded xq-sounds wooden hits with natural tabletop room decay (zero oscillators/beeps)',
  },
  checkmate_win: {
    event: 'checkmate_win',
    src: '/sounds/checkmate-win.mp3',
    expectedPath: '/sounds/checkmate-win.mp3',
    status: 'wooden_composite',
    gain: 0.96,
    description:
      'Three-impact physical wooden ending sequence (~1.80s: firm knock -> lighter clack -> deeper stronger impact with natural room resonance), composed from real xq-sounds wooden hits',
  },
  checkmate_lose: {
    event: 'checkmate_lose',
    src: '/sounds/checkmate-lose.mp3',
    expectedPath: '/sounds/checkmate-lose.mp3',
    status: 'wooden_composite',
    gain: 0.92,
    description:
      'Subdued three-impact physical wooden defeat sequence (~1.76s: firm knock -> softer clack -> heavier damped impact with natural room decay), composed from real xq-sounds wooden hits',
  },
  invalid_move: {
    event: 'invalid_move',
    src: null,
    expectedPath: '/sounds/invalid-move.mp3',
    status: 'temporary_placeholder',
    gain: 0.52,
    description:
      'TEMPORARY PLACEHOLDER — short low-pitched damped wood error thud (standalone asset missing)',
  },
};

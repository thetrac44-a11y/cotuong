import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  applyMove,
  createBoardFromPieces,
  createGameStateFromBoard,
  createInitialGameState,
  type Piece,
} from '@xiangqi-social/xiangqi-engine';
import {
  DEFAULT_SOUND_ASSETS,
  SOUND_SETTINGS_STORAGE_KEY,
} from '../src/features/audio/soundConfig.ts';
import {
  createInitialSoundSyncTracker,
  planGameStateSounds,
  planInteractionSound,
} from '../src/features/audio/soundEventPlanner.ts';
import { SoundManager, type StorageLike } from '../src/features/audio/SoundManager.ts';

function createMemoryStorage(): StorageLike & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem(key: string) {
      return data.has(key) ? (data.get(key) ?? null) : null;
    },
    setItem(key: string, value: string) {
      data.set(key, value);
    },
  };
}

function makePiece(id: string, color: 'RED' | 'BLACK', role: Piece['role']): Piece {
  return { id, color, role, hanzi: '將', vietnameseName: id };
}

describe('SoundManager — Wooden Audio Asset Manifest & Provenance', () => {
  it('wires local /sounds/ MP3s for move, capture, check, and checkmate with transparent provenance', () => {
    const storage = createMemoryStorage();
    const manager = new SoundManager({ storage });

    assert.equal(DEFAULT_SOUND_ASSETS.piece_move.status, 'authentic');
    assert.equal(DEFAULT_SOUND_ASSETS.piece_move.src, '/sounds/piece-move.mp3');
    assert.equal(DEFAULT_SOUND_ASSETS.piece_capture.status, 'authentic');
    assert.equal(DEFAULT_SOUND_ASSETS.piece_capture.src, '/sounds/piece-capture.mp3');

    assert.equal(DEFAULT_SOUND_ASSETS.check.status, 'wooden_composite');
    assert.equal(DEFAULT_SOUND_ASSETS.check.src, '/sounds/check.mp3');
    assert.equal(DEFAULT_SOUND_ASSETS.checkmate_win.status, 'wooden_composite');
    assert.equal(DEFAULT_SOUND_ASSETS.checkmate_win.src, '/sounds/checkmate-win.mp3');
    assert.equal(DEFAULT_SOUND_ASSETS.checkmate_lose.status, 'wooden_composite');
    assert.equal(DEFAULT_SOUND_ASSETS.checkmate_lose.src, '/sounds/checkmate-lose.mp3');

    assert.deepEqual(
      manager.getDerivedWoodenAssets().map((a) => a.event),
      ['check', 'checkmate_win', 'checkmate_lose']
    );
    assert.deepEqual(
      manager.getMissingAssets().map((a) => a.event),
      ['piece_select', 'invalid_move']
    );

    assert.equal(manager.playCheck('seq-1'), true);
    assert.equal(manager.getLastPlayedRecord()?.source, 'wooden_composite_file');
    assert.equal(manager.playCheckmate('win', 'mate-1'), true);
    assert.equal(manager.getLastPlayedRecord()?.source, 'wooden_composite_file');
    assert.equal(manager.playCheckmate('lose', 'mate-2'), true);
    assert.equal(manager.getLastPlayedRecord()?.source, 'wooden_composite_file');
  });
});

describe('SoundManager — Mute Settings, Volume Levels & Sequence Deduplication', () => {
  it('respects global mute and applies different independent volume levels cleanly across reload', () => {
    const storage = createMemoryStorage();
    let clock = 1000;
    const manager = new SoundManager({ storage, now: () => (clock += 100) });

    // Different volume levels for board SFX (checkmate/move) vs check notification
    manager.setVolume(0.25);
    manager.setCheckVolume(0.95);
    assert.equal(manager.playCheckmate('win', 'v1'), true);
    const lowMateVol = manager.getLastPlayedRecord()?.effectiveVolume ?? 0;

    manager.setVolume(1.0);
    assert.equal(manager.playCheckmate('win', 'v2'), true);
    const highMateVol = manager.getLastPlayedRecord()?.effectiveVolume ?? 0;
    assert.ok(highMateVol > lowMateVol * 3);

    assert.equal(manager.playCheck('c1'), true);
    const highCheckVol = manager.getLastPlayedRecord()?.effectiveVolume ?? 0;
    manager.setCheckVolume(0.3);
    assert.equal(manager.playCheck('c2'), true);
    const lowCheckVol = manager.getLastPlayedRecord()?.effectiveVolume ?? 0;
    assert.ok(highCheckVol > lowCheckVol * 2.5);

    // Check volume works independently even if general board volume is 0
    manager.setVolume(0);
    assert.equal(manager.playMove('m-zero'), false);
    assert.equal(manager.playCheck('c3'), true);

    // Global mute silences ALL events including check and checkmate
    manager.setVolume(0.8);
    manager.setCheckVolume(0.85);
    manager.setEnabled(false);
    assert.equal(manager.playMove('m-muted'), false);
    assert.equal(manager.playCapture('cap-muted'), false);
    assert.equal(manager.playCheck('chk-muted'), false);
    assert.equal(manager.playCheckmate('win', 'mate-muted'), false);
    assert.equal(manager.playCheckmate('lose', 'mate-muted-2'), false);
    assert.equal(manager.playInvalidMove(), false);

    // Persistence across page reload
    assert.ok(storage.getItem(SOUND_SETTINGS_STORAGE_KEY));
    const reloaded = new SoundManager({ storage, now: () => (clock += 100) });
    assert.equal(reloaded.isEnabled(), false);
    assert.equal(reloaded.getVolume(), 0.8);
    assert.equal(reloaded.getCheckVolume(), 0.85);
    assert.equal(reloaded.playCheck('c4'), false);

    reloaded.setEnabled(true);
    assert.equal(reloaded.playCheck('c4'), true);
  });

  it('prevents duplicate playback for the same move sequence ID', () => {
    const storage = createMemoryStorage();
    let clock = 5000;
    const manager = new SoundManager({ storage, debounceMs: 35, now: () => (clock += 500) });

    assert.equal(manager.playCheck('3:red-cannon-r:7,4->3,4'), true);
    assert.equal(manager.playCheck('3:red-cannon-r:7,4->3,4'), false);
    assert.equal(manager.playCheck('5:red-chariot-l:2,4->1,4'), true);

    manager.resetMatchSequenceTracking();
    assert.equal(manager.playCheck('3:red-cannon-r:7,4->3,4'), true);
  });
});

describe('Check & Checkmate Event Logic — All 6 Required Scenarios', () => {
  it('1) normal check & 2) repeated check after a new valid move (with zero re-render/invalid duplicates)', () => {
    // Board with Red Chariot able to check Black General twice across consecutive valid turns
    const board = createBoardFromPieces([
      { ...makePiece('bg', 'BLACK', 'GENERAL'), row: 0, col: 4 },
      { ...makePiece('rr', 'RED', 'CHARIOT'), row: 3, col: 5 },
      { ...makePiece('rg', 'RED', 'GENERAL'), row: 9, col: 3 },
    ]);
    let state = createGameStateFromBoard(board, 'RED');
    let tracker = createInitialSoundSyncTracker(state.lastMove);

    // Move 1 (Red): Chariot (3,5) -> (3,4) delivers NORMAL CHECK
    const m1 = applyMove(state, { row: 3, col: 5 }, { row: 3, col: 4 });
    assert.equal(m1.ok, true);
    state = m1.state;
    assert.equal(state.status, 'CHECK');
    const p1 = planGameStateSounds(state, tracker, 'RED', false);
    tracker = p1.nextTracker;
    assert.deepEqual(
      p1.actions.map((a) => a.type),
      ['move', 'check']
    );

    // Re-render on same check state -> ZERO sounds
    const p1Rerender = planGameStateSounds(state, tracker, 'RED', false);
    tracker = p1Rerender.nextTracker;
    assert.deepEqual(p1Rerender.actions, []);

    // Invalid move attempt while in check -> engine rejects, ZERO check replay
    const invalid = applyMove(state, { row: 0, col: 4 }, { row: 1, col: 4 });
    assert.equal(invalid.ok, false);
    assert.deepEqual(planGameStateSounds(state, tracker, 'RED', false).actions, []);

    // Move 2 (Black): General (0,4) -> (0,5) escapes check -> normal move only
    const m2 = applyMove(state, { row: 0, col: 4 }, { row: 0, col: 5 });
    assert.equal(m2.ok, true);
    state = m2.state;
    assert.equal(state.status, 'PLAYING');
    const p2 = planGameStateSounds(state, tracker, 'RED', false);
    tracker = p2.nextTracker;
    assert.deepEqual(
      p2.actions.map((a) => a.type),
      ['move']
    );

    // Move 3 (Red): Chariot (3,4) -> (3,5) delivers REPEATED CHECK after a new valid move!
    const m3 = applyMove(state, { row: 3, col: 4 }, { row: 3, col: 5 });
    assert.equal(m3.ok, true);
    state = m3.state;
    assert.equal(state.status, 'CHECK');
    const p3 = planGameStateSounds(state, tracker, 'RED', false);
    tracker = p3.nextTracker;
    assert.deepEqual(
      p3.actions.map((a) => a.type),
      ['move', 'check']
    );
    assert.notEqual(p3.actions[1]?.sequenceKey, p1.actions[1]?.sequenceKey);
  });

  it('3) checkmate plays dedicated checkmate sound without simultaneous check sound', () => {
    const mateBoard = createBoardFromPieces([
      { ...makePiece('bg', 'BLACK', 'GENERAL'), row: 0, col: 4 },
      { ...makePiece('rr1', 'RED', 'CHARIOT'), row: 1, col: 0 },
      { ...makePiece('rr2', 'RED', 'CHARIOT'), row: 2, col: 1 },
      { ...makePiece('rg', 'RED', 'GENERAL'), row: 9, col: 3 },
    ]);
    const initial = createGameStateFromBoard(mateBoard, 'RED');
    const tracker = createInitialSoundSyncTracker(initial.lastMove);

    const mateMove = applyMove(initial, { row: 2, col: 1 }, { row: 0, col: 1 });
    assert.equal(mateMove.ok, true);
    assert.equal(mateMove.state.status, 'CHECKMATE');
    assert.equal(mateMove.state.lastMove?.capturedPiece, null);
    assert.equal(mateMove.state.lastMove?.gaveCheck, true);

    const plan = planGameStateSounds(mateMove.state, tracker, 'RED', false);
    assert.deepEqual(
      plan.actions.map((a) => a.type),
      ['move', 'checkmate']
    );
    assert.equal(plan.actions.some((a) => a.type === 'check'), false);

    // Duplicate protection on re-render
    assert.deepEqual(planGameStateSounds(mateMove.state, plan.nextTracker, 'RED', false).actions, []);
  });

  it('4) checkmate after a capture plays capture + checkmate ONLY (never normal move or check)', () => {
    // Red Chariot (2,1) captures Black Chariot at (0,1) to deliver unblockable back-rank CHECKMATE
    const capMateBoard = createBoardFromPieces([
      { ...makePiece('bg', 'BLACK', 'GENERAL'), row: 0, col: 4 },
      { ...makePiece('bc', 'BLACK', 'CHARIOT'), row: 0, col: 1 },
      { ...makePiece('rr1', 'RED', 'CHARIOT'), row: 1, col: 0 },
      { ...makePiece('rr2', 'RED', 'CHARIOT'), row: 2, col: 1 },
      { ...makePiece('rg', 'RED', 'GENERAL'), row: 9, col: 3 },
    ]);
    const initial = createGameStateFromBoard(capMateBoard, 'RED');
    const tracker = createInitialSoundSyncTracker(initial.lastMove);

    const capMateMove = applyMove(initial, { row: 2, col: 1 }, { row: 0, col: 1 });
    assert.equal(capMateMove.ok, true);
    assert.equal(capMateMove.state.status, 'CHECKMATE');
    assert.equal(capMateMove.state.lastMove?.capturedPiece?.id, 'bc');
    assert.equal(capMateMove.state.lastMove?.gaveCheck, true);

    const plan = planGameStateSounds(capMateMove.state, tracker, 'RED', false);
    assert.deepEqual(
      plan.actions.map((a) => a.type),
      ['capture', 'checkmate']
    );
    assert.equal(plan.actions.some((a) => a.type === 'move'), false);
    assert.equal(plan.actions.some((a) => a.type === 'check'), false);

    const mateAction = plan.actions[1];
    assert.ok(mateAction && mateAction.type === 'checkmate');
    assert.equal(mateAction.outcome, 'win');
  });

  it('also handles opening capture-check from standard initial board cleanly', () => {
    let state = createInitialGameState();
    let tracker = createInitialSoundSyncTracker(state.lastMove);

    const m1 = applyMove(state, { row: 7, col: 7 }, { row: 7, col: 4 });
    assert.equal(m1.ok, true);
    state = m1.state;
    tracker = planGameStateSounds(state, tracker, 'RED', false).nextTracker;

    const m2 = applyMove(state, { row: 2, col: 7 }, { row: 2, col: 4 });
    assert.equal(m2.ok, true);
    state = m2.state;
    tracker = planGameStateSounds(state, tracker, 'RED', false).nextTracker;

    const m3 = applyMove(state, { row: 7, col: 4 }, { row: 3, col: 4 });
    assert.equal(m3.ok, true);
    state = m3.state;
    assert.equal(state.status, 'CHECK');

    const p3 = planGameStateSounds(state, tracker, 'RED', false);
    assert.deepEqual(
      p3.actions.map((a) => a.type),
      ['capture', 'check']
    );
  });

  it('5) invalid moves trigger NO interaction or state sound (M2.5) and PERPETUAL_CHECK_LOSS plays decisive end sound once without duplicate check', () => {
    assert.equal(planInteractionSound('invalid'), null);
    assert.equal(planInteractionSound('deselected'), null);
    assert.equal(planInteractionSound('ignored'), null);
    assert.equal(planInteractionSound('moved'), null);
    assert.equal(planInteractionSound('selected'), 'select');

    // Build a real PERPETUAL_CHECK_LOSS state via the engine
    const board = createBoardFromPieces([
      { ...makePiece('bg', 'BLACK', 'GENERAL'), row: 0, col: 4 },
      { ...makePiece('rr', 'RED', 'CHARIOT'), row: 5, col: 0 },
      { ...makePiece('rg', 'RED', 'GENERAL'), row: 9, col: 3 },
    ]);
    let state = createGameStateFromBoard(board, 'RED');
    const setup = applyMove(state, { row: 5, col: 0 }, { row: 5, col: 4 });
    assert.equal(setup.ok, true);
    if (!setup.ok) return;
    state = setup.state;

    const loop = [
      [{ row: 0, col: 4 }, { row: 0, col: 5 }],
      [{ row: 5, col: 4 }, { row: 5, col: 5 }],
      [{ row: 0, col: 5 }, { row: 0, col: 4 }],
      [{ row: 5, col: 5 }, { row: 5, col: 4 }],
    ] as const;

    let tracker = createInitialSoundSyncTracker(state.lastMove);
    for (let repeat = 0; repeat < 3; repeat += 1) {
      for (const [from, to] of loop) {
        const step = applyMove(state, from, to);
        assert.equal(step.ok, true);
        if (!step.ok) return;
        state = step.state;
        const plan = planGameStateSounds(state, tracker, 'RED', false);
        tracker = plan.nextTracker;

        if (state.status === 'PERPETUAL_CHECK_LOSS') {
          assert.deepEqual(
            plan.actions.map((a) => a.type),
            ['move', 'checkmate']
          );
          assert.equal(plan.actions.some((a) => a.type === 'check'), false);
          const endAction = plan.actions[1];
          assert.ok(endAction && endAction.type === 'checkmate');
          assert.equal(endAction.outcome, 'lose'); // Red lost by perpetual check
          // Re-render produces zero duplicate sounds
          assert.deepEqual(planGameStateSounds(state, tracker, 'RED', false).actions, []);
        }
      }
    }

    assert.equal(state.status, 'PERPETUAL_CHECK_LOSS');
  });
});

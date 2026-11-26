import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DEFAULT_RULESET_CONFIG,
  agreeDraw,
  applyMove,
  buildCycleStepToken,
  canonicalizeCycleSignature,
  createBoardFromPieces,
  createGameStateFromBoard,
  createGameStateFromFen,
  createInitialGameState,
  evaluateRepetition,
  isMoveLimitDraw,
  resignGame,
  resolveGameOutcome,
  restoreGameState,
  serializeGameState,
  type BoardStatusEvaluation,
  type Coord,
  type GameState,
  type GameStateSnapshot,
  type PieceColor,
  type PieceRole,
  type PlacedPiece,
  type RepetitionEvaluation,
  type RuleSetConfig,
} from '../src/index.ts';

let seq = 1;
function p(
  color: PieceColor,
  role: PieceRole,
  row: number,
  col: number,
  id?: string
): PlacedPiece {
  return {
    id: id ?? `m24-${color[0]}-${role[0]}-${seq++}`,
    color,
    role,
    hanzi: role[0] ?? 'X',
    vietnameseName: `${role} ${color}`,
    row,
    col,
  };
}

function mustMove(state: GameState, from: Coord, to: Coord): GameState {
  const res = applyMove(state, from, to);
  if (!res.ok) {
    throw new Error(
      `Expected legal move (${from.row},${from.col})->(${to.row},${to.col}), got ${res.reason}`
    );
  }
  return res.state;
}

function playSequence(
  initial: GameState,
  moves: readonly (readonly [Coord, Coord])[]
): GameState {
  let state = initial;
  for (const [from, to] of moves) {
    state = mustMove(state, from, to);
  }
  return state;
}

/**
 * Reusable 4-ply neutral board:
 * - Red General (9,3), Black General (0,5) (different files, no Flying General)
 * - Red Chariot (5,0), Black Chariot (4,8)
 */
function createNeutralLoopState(
  options: { noCaptureHalfMoves?: number; fenHalfMoveClock?: number; ruleset?: RuleSetConfig } = {}
): GameState {
  const board = createBoardFromPieces([
    p('RED', 'GENERAL', 9, 3),
    p('BLACK', 'GENERAL', 0, 5),
    p('RED', 'CHARIOT', 5, 0),
    p('BLACK', 'CHARIOT', 4, 8),
  ]);
  return createGameStateFromBoard(board, 'RED', options);
}

const NEUTRAL_CYCLE_X: readonly (readonly [Coord, Coord])[] = [
  [{ row: 5, col: 0 }, { row: 5, col: 1 }], // Red Chariot out
  [{ row: 4, col: 8 }, { row: 4, col: 7 }], // Black Chariot out
  [{ row: 5, col: 1 }, { row: 5, col: 0 }], // Red Chariot back
  [{ row: 4, col: 7 }, { row: 4, col: 8 }], // Black Chariot back
];

const NEUTRAL_CYCLE_Y: readonly (readonly [Coord, Coord])[] = [
  [{ row: 5, col: 0 }, { row: 5, col: 2 }],
  [{ row: 4, col: 8 }, { row: 4, col: 6 }],
  [{ row: 5, col: 2 }, { row: 5, col: 0 }],
  [{ row: 4, col: 6 }, { row: 4, col: 8 }],
];

const NEUTRAL_CYCLE_Z: readonly (readonly [Coord, Coord])[] = [
  [{ row: 5, col: 0 }, { row: 5, col: 3 }],
  [{ row: 4, col: 8 }, { row: 4, col: 5 }],
  [{ row: 5, col: 3 }, { row: 5, col: 0 }],
  [{ row: 4, col: 5 }, { row: 4, col: 8 }],
];

/**
 * Reusable 7-piece authentic Xiangqi Mutual Perpetual Check board (AR-2):
 * - Black General (0,3), Red General (9,3), Red Soldier (5,3) (prevents Flying General)
 * - Red Cannon R1 (0,8), Black Chariot B1 (9,8)
 * - Red Cannon R_c (0,5) shuttles (0,5) <-> (9,5)
 * - Black Cannon B_c (0,6) shuttles (0,6) <-> (9,6)
 *
 * Every single move in the 4-ply loop escapes the opponent's check AND delivers check!
 */
function createMutualPerpetualCheckState(
  options: { noCaptureHalfMoves?: number; fenHalfMoveClock?: number; ruleset?: RuleSetConfig } = {}
): GameState {
  const board = createBoardFromPieces([
    p('BLACK', 'GENERAL', 0, 3),
    p('RED', 'GENERAL', 9, 3),
    p('RED', 'SOLDIER', 5, 3),
    p('RED', 'CANNON', 0, 8),
    p('BLACK', 'CHARIOT', 9, 8),
    p('RED', 'CANNON', 0, 5),
    p('BLACK', 'CANNON', 0, 6),
  ]);
  return createGameStateFromBoard(board, 'RED', options);
}

const MUTUAL_CHECK_CYCLE: readonly (readonly [Coord, Coord])[] = [
  [{ row: 0, col: 5 }, { row: 9, col: 5 }], // Red blocks B1 (9,8), uncovers R1 (0,8) over B_c (0,6) -> CHECK!
  [{ row: 0, col: 6 }, { row: 9, col: 6 }], // Black clears R1 screen, checks Red General over R_c (9,5) -> CHECK!
  [{ row: 9, col: 5 }, { row: 0, col: 5 }], // Red clears B_c screen (B_c blocks B1), forms R1 screen -> CHECK!
  [{ row: 9, col: 6 }, { row: 0, col: 6 }], // Black makes 2 screens on row 0, uncovers B1 (9,8) -> CHECK!
];

describe('M2.4 — A. Neutral Repetition & Cycle Rotation Canonicalization (D2)', () => {
  it('follows 1st -> 2nd (quiet) -> 3rd (warning, preserved without duplicates) -> 4th (DRAW_REPETITION)', () => {
    let state = createNeutralLoopState();

    // 1st occurrence (initial anchor + moves 1..3): no cycle closed yet
    state = mustMove(state, NEUTRAL_CYCLE_X[0]![0], NEUTRAL_CYCLE_X[0]![1]);
    state = mustMove(state, NEUTRAL_CYCLE_X[1]![0], NEUTRAL_CYCLE_X[1]![1]);
    state = mustMove(state, NEUTRAL_CYCLE_X[2]![0], NEUTRAL_CYCLE_X[2]![1]);
    assert.equal(state.status, 'PLAYING');
    assert.equal(state.repetitionWarning, null);
    assert.equal(Object.keys(state.cycleCounts).length, 0);

    // Move 4 closes 1st repeated cycle -> 2nd occurrence (quiet, no warning)
    state = mustMove(state, NEUTRAL_CYCLE_X[3]![0], NEUTRAL_CYCLE_X[3]![1]);
    assert.equal(state.status, 'PLAYING');
    assert.equal(state.repetitionWarning, null);
    const signatures = Object.keys(state.cycleCounts);
    assert.equal(signatures.length, 1);
    const sig = signatures[0]!;
    assert.equal(state.cycleCounts[sig], 2);

    // Moves 5..7 are rotated plies of the SAME 2nd occurrence -> must NOT over-count to 3
    for (let i = 0; i < 3; i += 1) {
      state = mustMove(state, NEUTRAL_CYCLE_X[i]![0], NEUTRAL_CYCLE_X[i]![1]);
      assert.equal(state.status, 'PLAYING');
      assert.equal(state.repetitionWarning, null);
      assert.equal(state.cycleCounts[sig], 2);
    }

    // Move 8 completes 2nd repeated cycle -> 3rd occurrence -> REPETITION_DRAW_WARNING
    state = mustMove(state, NEUTRAL_CYCLE_X[3]![0], NEUTRAL_CYCLE_X[3]![1]);
    assert.equal(state.status, 'PLAYING');
    assert.equal(state.cycleCounts[sig], 3);
    assert.ok(state.repetitionWarning !== null);
    assert.equal(state.repetitionWarning.type, 'REPETITION_DRAW_WARNING');
    assert.equal(state.repetitionWarning.offendingColor, null);
    assert.equal(state.repetitionWarning.cycleSignature, sig);
    assert.equal(state.repetitionWarning.occurrenceCount, 3);
    const warningRef = state.repetitionWarning;

    // Moves 9..11 continue through rotated plies of occurrence 3:
    // MUST preserve existing warning without emitting duplicate warnings or ending early
    for (let i = 0; i < 3; i += 1) {
      const prevState = state;
      state = mustMove(state, NEUTRAL_CYCLE_X[i]![0], NEUTRAL_CYCLE_X[i]![1]);
      assert.equal(state.status, 'PLAYING');
      assert.equal(state.cycleCounts[sig], 3);
      assert.equal(state.repetitionWarning, warningRef);

      // Explicitly verify evaluateRepetition marks warningEmitted = false for rotated plies
      const checkEval = evaluateRepetition({
        previousPositionCounts: prevState.positionCounts,
        positionHistory: state.positionHistory,
        moveHistory: state.moveHistory,
        cycleCounts: prevState.cycleCounts,
        cycleLastCountedPly: prevState.cycleLastCountedPly,
        previousWarning: prevState.repetitionWarning,
        ruleset: state.ruleset,
      });
      assert.equal(checkEval.warningEmitted, false);
      assert.equal(checkEval.isNewOccurrence, false);
    }

    // Move 12 completes 3rd repeated cycle -> 4th occurrence -> DRAW_REPETITION
    state = mustMove(state, NEUTRAL_CYCLE_X[3]![0], NEUTRAL_CYCLE_X[3]![1]);
    assert.equal(state.status, 'DRAW');
    assert.equal(state.resultReason, 'DRAW_REPETITION');
    assert.equal(state.winner, null);
    assert.equal(state.repetitionWarning, null);
    assert.equal(state.cycleCounts[sig], 4);
  });

  it('never combines different repeated cycles returning to the same board position', () => {
    let state = createNeutralLoopState();
    const anchorKey = state.positionHistory[0]!;

    // Play 3 completely distinct cycles returning to exact anchorKey: X, Y, Z
    state = playSequence(state, NEUTRAL_CYCLE_X);
    assert.equal(state.positionCounts[anchorKey], 2);
    assert.equal(state.repetitionWarning, null);

    state = playSequence(state, NEUTRAL_CYCLE_Y);
    assert.equal(state.positionCounts[anchorKey], 3);
    assert.equal(state.repetitionWarning, null);
    assert.equal(state.status, 'PLAYING');

    state = playSequence(state, NEUTRAL_CYCLE_Z);
    assert.equal(state.positionCounts[anchorKey], 4);
    assert.equal(state.repetitionWarning, null);
    assert.equal(state.status, 'PLAYING');

    // All 3 cycles are tracked independently with count 2 each
    const counts = Object.values(state.cycleCounts);
    assert.equal(counts.length, 3);
    assert.ok(counts.every((c) => c === 2));
  });

  it('canonicalizes cycle rotations consistently and excludes piece IDs from cycle identity', () => {
    const steps = ['posA@5,0->5,1:RED:CHARIOT:0', 'posB@4,8->4,7:BLACK:CHARIOT:0', 'posC@5,1->5,0:RED:CHARIOT:0', 'posD@4,7->4,8:BLACK:CHARIOT:0'];
    const r0 = canonicalizeCycleSignature(steps);
    const r1 = canonicalizeCycleSignature([steps[1]!, steps[2]!, steps[3]!, steps[0]!]);
    const r2 = canonicalizeCycleSignature([steps[2]!, steps[3]!, steps[0]!, steps[1]!]);
    const r3 = canonicalizeCycleSignature([steps[3]!, steps[0]!, steps[1]!, steps[2]!]);
    assert.equal(r0, r1);
    assert.equal(r1, r2);
    assert.equal(r2, r3);

    // Changing checking flag or move order produces a distinct signature
    const alteredCheck = canonicalizeCycleSignature([
      'posA@5,0->5,1:RED:CHARIOT:1',
      steps[1]!,
      steps[2]!,
      steps[3]!,
    ]);
    assert.ok(r0 !== alteredCheck);

    // Step tokens never include piece IDs
    const moveWithIdA = mustMove(createNeutralLoopState(), { row: 5, col: 0 }, { row: 5, col: 1 }).lastMove!;
    const token = buildCycleStepToken('4k4/9/9/9/9/9/9/9/9/4K4 w', moveWithIdA);
    assert.equal(token.includes(moveWithIdA.piece.id), false);

    // Real gameplay test: discover Cycle X from A (A->B->C->D->A), detour, then re-enter at C (C->D->A->B->C)
    let state = createNeutralLoopState();
    // 1st repeat of Cycle X discovered starting at A (plies 1..4)
    state = playSequence(state, NEUTRAL_CYCLE_X);
    const sigX = Object.keys(state.cycleCounts)[0]!;
    assert.equal(state.cycleCounts[sigX], 2);

    // Detour that lands at position C (Red Chariot at (5,1), Black Chariot at (4,7), Red to move) via a different path:
    // From A ((5,0),(4,8)): Red (5,0)->(6,0), Black (4,8)->(4,7), Red (6,0)->(6,1), Black (4,7)->(3,7), Red (6,1)->(5,1), Black (3,7)->(4,7)
    state = playSequence(state, [
      [{ row: 5, col: 0 }, { row: 6, col: 0 }],
      [{ row: 4, col: 8 }, { row: 4, col: 7 }],
      [{ row: 6, col: 0 }, { row: 6, col: 1 }],
      [{ row: 4, col: 7 }, { row: 3, col: 7 }],
      [{ row: 6, col: 1 }, { row: 5, col: 1 }],
      [{ row: 3, col: 7 }, { row: 4, col: 7 }],
    ]);
    assert.equal(state.cycleCounts[sigX], 2);

    // Now play the exact same Cycle X starting from C (C -> D -> A -> B -> C)!
    state = playSequence(state, [
      NEUTRAL_CYCLE_X[2]!, // (5,1)->(5,0)
      NEUTRAL_CYCLE_X[3]!, // (4,7)->(4,8)
      NEUTRAL_CYCLE_X[0]!, // (5,0)->(5,1)
      NEUTRAL_CYCLE_X[1]!, // (4,8)->(4,7) -> closes rotated Cycle X at C!
    ]);

    // Recognized as the EXACT same canonical cycle -> occurrence 3 -> REPETITION_DRAW_WARNING!
    assert.equal(state.cycleCounts[sigX], 3);
    assert.equal(state.repetitionWarning?.type, 'REPETITION_DRAW_WARNING');
    assert.equal(state.repetitionWarning?.cycleSignature, sigX);
  });

  it('clears neutral repetition warning when a player breaks the cycle', () => {
    let state = createNeutralLoopState();
    state = playSequence(state, NEUTRAL_CYCLE_X); // 2nd
    state = playSequence(state, NEUTRAL_CYCLE_X); // 3rd -> warning
    assert.equal(state.repetitionWarning?.type, 'REPETITION_DRAW_WARNING');

    // Red breaks the cycle with a different move
    state = mustMove(state, { row: 5, col: 0 }, { row: 6, col: 0 });
    assert.equal(state.repetitionWarning, null);
    assert.equal(state.status, 'PLAYING');
  });
});

describe('M2.4 — B. Perpetual Check Detection (D1, AR-1, AR-3)', () => {
  it('warns on 3rd occurrence and awards PERPETUAL_CHECK_LOSS on 4th occurrence (Red unilateral check)', () => {
    // Red Chariot (5,0) moves onto col 4 to start perpetual check against Black General (0,4)<->(0,5)
    const board = createBoardFromPieces([
      p('BLACK', 'GENERAL', 0, 4),
      p('RED', 'GENERAL', 9, 3),
      p('RED', 'CHARIOT', 5, 0),
    ]);
    let state = createGameStateFromBoard(board, 'RED');

    // Setup move: Red Chariot (5,0) -> (5,4) checks Black General (0,4) [anchor B = 1st occurrence]
    state = mustMove(state, { row: 5, col: 0 }, { row: 5, col: 4 });
    assert.equal(state.status, 'CHECK');
    assert.equal(state.repetitionWarning, null);

    const checkLoop: readonly (readonly [Coord, Coord])[] = [
      [{ row: 0, col: 4 }, { row: 0, col: 5 }], // Black General evades
      [{ row: 5, col: 4 }, { row: 5, col: 5 }], // Red Chariot checks (0,5)
      [{ row: 0, col: 5 }, { row: 0, col: 4 }], // Black General evades
      [{ row: 5, col: 5 }, { row: 5, col: 4 }], // Red Chariot checks (0,4) -> returns to B
    ];

    // 2nd occurrence (1st repeat): quiet, no warning
    state = playSequence(state, checkLoop);
    assert.equal(state.status, 'CHECK');
    assert.equal(state.repetitionWarning, null);

    // 3rd occurrence (2nd repeat): PERPETUAL_CHECK_WARNING, match stays active (CHECK)
    state = playSequence(state, checkLoop);
    assert.equal(state.status, 'CHECK');
    assert.ok(state.repetitionWarning !== null);
    assert.equal(state.repetitionWarning.type, 'PERPETUAL_CHECK_WARNING');
    assert.equal(state.repetitionWarning.offendingColor, 'RED');
    assert.equal(state.repetitionWarning.occurrenceCount, 3);

    // Verify breaking the cycle after warning clears warning cleanly
    const broken = mustMove(
      mustMove(state, { row: 0, col: 4 }, { row: 0, col: 5 }),
      { row: 5, col: 4 },
      { row: 5, col: 0 }
    );
    assert.equal(broken.status, 'PLAYING');
    assert.equal(broken.repetitionWarning, null);

    // 4th occurrence (3rd repeat continuing prohibited cycle): PERPETUAL_CHECK_LOSS -> Black wins!
    state = playSequence(state, checkLoop);
    assert.equal(state.status, 'PERPETUAL_CHECK_LOSS');
    assert.equal(state.resultReason, 'PERPETUAL_CHECK_LOSS');
    assert.equal(state.winner, 'BLACK');
    assert.equal(state.repetitionWarning, null);
  });

  it('detects unilateral perpetual check by BLACK symmetrically (Red wins on 4th occurrence)', () => {
    const board = createBoardFromPieces([
      p('RED', 'GENERAL', 9, 4),
      p('BLACK', 'GENERAL', 0, 3),
      p('BLACK', 'CHARIOT', 4, 0),
    ]);
    let state = createGameStateFromBoard(board, 'BLACK');

    // Setup check: Black Chariot (4,0)->(4,4) checks Red General (9,4)
    state = mustMove(state, { row: 4, col: 0 }, { row: 4, col: 4 });
    assert.equal(state.status, 'CHECK');

    const blackCheckLoop: readonly (readonly [Coord, Coord])[] = [
      [{ row: 9, col: 4 }, { row: 9, col: 5 }], // Red General evades
      [{ row: 4, col: 4 }, { row: 4, col: 5 }], // Black Chariot checks
      [{ row: 9, col: 5 }, { row: 9, col: 4 }], // Red General evades
      [{ row: 4, col: 5 }, { row: 4, col: 4 }], // Black Chariot checks
    ];

    state = playSequence(state, blackCheckLoop); // 2nd
    assert.equal(state.repetitionWarning, null);

    state = playSequence(state, blackCheckLoop); // 3rd -> warning for BLACK
    assert.equal(state.status, 'CHECK');
    assert.equal(state.repetitionWarning?.type, 'PERPETUAL_CHECK_WARNING');
    assert.equal(state.repetitionWarning?.offendingColor, 'BLACK');

    state = playSequence(state, blackCheckLoop); // 4th -> Black loses, Red wins
    assert.equal(state.status, 'PERPETUAL_CHECK_LOSS');
    assert.equal(state.resultReason, 'PERPETUAL_CHECK_LOSS');
    assert.equal(state.winner, 'RED');
  });

  it('detects perpetual check with alternating Chariot and Horse checks (AR-3)', () => {
    // Simple 8-ply cycle with strictly alternating HORSE -> CHARIOT -> HORSE -> CHARIOT checks
    // and ZERO inner sub-cycles (all 4 (Horse, Chariot) pairs are distinct):
    // Black General (0,4), Red General (9,3), Red Chariot (0,8), Red Horse (3,3), Black Chariot (0,6)
    const board = createBoardFromPieces([
      p('BLACK', 'GENERAL', 0, 4),
      p('RED', 'GENERAL', 9, 3),
      p('RED', 'CHARIOT', 0, 8),
      p('RED', 'HORSE', 3, 3),
      p('BLACK', 'CHARIOT', 0, 6),
    ]);
    let state = createGameStateFromBoard(board, 'RED');
    assert.equal(state.status, 'PLAYING');

    const alternatingLoop: readonly (readonly [Coord, Coord])[] = [
      [{ row: 3, col: 3 }, { row: 1, col: 2 }], // Red HORSE checks (0,4)
      [{ row: 0, col: 4 }, { row: 1, col: 4 }], // Black General evades to (1,4)
      [{ row: 0, col: 8 }, { row: 1, col: 8 }], // Red CHARIOT checks (1,4) along row 1
      [{ row: 0, col: 6 }, { row: 1, col: 6 }], // Black Chariot blocks row 1
      [{ row: 1, col: 2 }, { row: 3, col: 3 }], // Red HORSE checks (1,4)
      [{ row: 1, col: 4 }, { row: 0, col: 4 }], // Black General evades to (0,4)
      [{ row: 1, col: 8 }, { row: 0, col: 8 }], // Red CHARIOT checks (0,4) along row 0
      [{ row: 1, col: 6 }, { row: 0, col: 6 }], // Black Chariot blocks row 0 -> back to exact A
    ];

    // 2nd occurrence (1st repeat): verify all 4 Red moves gave check strictly alternating HORSE/CHARIOT
    state = playSequence(state, alternatingLoop);
    assert.equal(state.status, 'PLAYING');
    assert.equal(state.repetitionWarning, null);
    const redMoves = state.moveHistory.filter((m) => m.piece.color === 'RED');
    assert.equal(redMoves.length, 4);
    assert.ok(redMoves.every((m) => m.gaveCheck));
    assert.equal(redMoves[0]?.piece.role, 'HORSE');
    assert.equal(redMoves[1]?.piece.role, 'CHARIOT');
    assert.equal(redMoves[2]?.piece.role, 'HORSE');
    assert.equal(redMoves[3]?.piece.role, 'CHARIOT');

    // 3rd occurrence: PERPETUAL_CHECK_WARNING
    state = playSequence(state, alternatingLoop);
    assert.equal(state.repetitionWarning?.type, 'PERPETUAL_CHECK_WARNING');
    assert.equal(state.repetitionWarning?.offendingColor, 'RED');
    assert.equal(state.repetitionWarning?.occurrenceCount, 3);

    // 4th occurrence: PERPETUAL_CHECK_LOSS -> Black wins
    state = playSequence(state, alternatingLoop);
    assert.equal(state.status, 'PERPETUAL_CHECK_LOSS');
    assert.equal(state.resultReason, 'PERPETUAL_CHECK_LOSS');
    assert.equal(state.winner, 'BLACK');
  });

  it('does NOT trigger perpetual check on normal non-repeating checks', () => {
    const board = createBoardFromPieces([
      p('BLACK', 'GENERAL', 0, 4),
      p('RED', 'GENERAL', 9, 3),
      p('RED', 'CHARIOT', 5, 0),
      p('RED', 'HORSE', 3, 3),
    ]);
    let state = createGameStateFromBoard(board, 'RED');

    // Series of distinct non-repeating checks using Chariot and Horse
    state = mustMove(state, { row: 5, col: 0 }, { row: 5, col: 4 }); // Chariot check #1 on (0,4)
    assert.equal(state.status, 'CHECK');
    assert.equal(state.repetitionWarning, null);

    state = mustMove(state, { row: 0, col: 4 }, { row: 0, col: 5 });
    state = mustMove(state, { row: 5, col: 4 }, { row: 5, col: 5 }); // Chariot check #2 on (0,5)
    assert.equal(state.status, 'CHECK');
    assert.equal(state.repetitionWarning, null);

    state = mustMove(state, { row: 0, col: 5 }, { row: 0, col: 4 });
    state = mustMove(state, { row: 3, col: 3 }, { row: 1, col: 2 }); // Horse check #3 on (0,4) (new position!)
    assert.equal(state.status, 'CHECK');
    assert.equal(state.repetitionWarning, null);

    state = mustMove(state, { row: 0, col: 4 }, { row: 1, col: 4 });
    state = mustMove(state, { row: 5, col: 5 }, { row: 5, col: 4 }); // Chariot check #4 on (1,4) (new position!)
    assert.equal(state.status, 'CHECK');
    assert.equal(state.repetitionWarning, null);
    assert.equal(Object.keys(state.cycleCounts).length, 0);
  });

  it('does NOT misclassify a repeated cycle with only SOME checking moves as perpetual check', () => {
    // 4-ply cycle where Red checks on move 1, but move 3 is a quiet non-checking retreat
    const board = createBoardFromPieces([
      p('BLACK', 'GENERAL', 0, 4),
      p('RED', 'GENERAL', 9, 3),
      p('RED', 'CHARIOT', 5, 0),
    ]);
    let state = createGameStateFromBoard(board, 'RED');

    const partialCheckLoop: readonly (readonly [Coord, Coord])[] = [
      [{ row: 5, col: 0 }, { row: 5, col: 4 }], // Red checks (gaveCheck = true)
      [{ row: 0, col: 4 }, { row: 0, col: 5 }], // Black evades (gaveCheck = false)
      [{ row: 5, col: 4 }, { row: 5, col: 0 }], // Red retreats WITHOUT check (gaveCheck = false!)
      [{ row: 0, col: 5 }, { row: 0, col: 4 }], // Black returns (gaveCheck = false)
    ];

    state = playSequence(state, partialCheckLoop); // 2nd
    assert.equal(state.repetitionWarning, null);

    // 3rd occurrence: MUST be neutral REPETITION_DRAW_WARNING, NOT PERPETUAL_CHECK_WARNING!
    state = playSequence(state, partialCheckLoop);
    assert.equal(state.repetitionWarning?.type, 'REPETITION_DRAW_WARNING');
    assert.equal(state.repetitionWarning?.offendingColor, null);

    // 4th occurrence: MUST be DRAW_REPETITION, NOT PERPETUAL_CHECK_LOSS!
    state = playSequence(state, partialCheckLoop);
    assert.equal(state.status, 'DRAW');
    assert.equal(state.resultReason, 'DRAW_REPETITION');
    assert.equal(state.winner, null);
  });

  it('does NOT misclassify mixed check + chase as mutual draw (T-08 / AR-2)', () => {
    // Red Chariot continuously checks Black General while Black Chariot simultaneously chases an undefended Red Horse
    const board = createBoardFromPieces([
      p('BLACK', 'GENERAL', 0, 4),
      p('RED', 'GENERAL', 9, 3),
      p('RED', 'CHARIOT', 5, 0),
      p('BLACK', 'CHARIOT', 6, 8), // Chases Red Horse without checking Red General
      p('RED', 'HORSE', 6, 6),
    ]);
    let state = createGameStateFromBoard(board, 'RED');

    // Start cycle with Red checking Black General (0,4), Black General evades while still threatening / or Black moves General
    state = mustMove(state, { row: 5, col: 0 }, { row: 5, col: 4 });
    const checkLoop: readonly (readonly [Coord, Coord])[] = [
      [{ row: 0, col: 4 }, { row: 0, col: 5 }],
      [{ row: 5, col: 4 }, { row: 5, col: 5 }],
      [{ row: 0, col: 5 }, { row: 0, col: 4 }],
      [{ row: 5, col: 5 }, { row: 5, col: 4 }],
    ];

    state = playSequence(state, checkLoop); // 2nd
    state = playSequence(state, checkLoop); // 3rd -> unilateral PERPETUAL_CHECK_WARNING
    assert.equal(state.repetitionWarning?.type, 'PERPETUAL_CHECK_WARNING');
    assert.equal(state.repetitionWarning?.offendingColor, 'RED');

    state = playSequence(state, checkLoop); // 4th -> unilateral PERPETUAL_CHECK_LOSS (not mutual draw)
    assert.equal(state.status, 'PERPETUAL_CHECK_LOSS');
    assert.equal(state.resultReason, 'PERPETUAL_CHECK_LOSS');
    assert.equal(state.winner, 'BLACK');
  });
});

describe('M2.4 — C. Mutual Perpetual Check (AR-2)', () => {
  it('warns with MUTUAL_PERPETUAL_CHECK_WARNING on 3rd occurrence and ends with DRAW_MUTUAL_REPETITION on 4th (evaluated before unilateral loss)', () => {
    let state = createMutualPerpetualCheckState();
    assert.equal(state.status, 'CHECK');
    assert.equal(state.inCheckColor, 'RED');

    // 2nd occurrence (plies 1..4): verify EVERY move by BOTH Red and Black gave check!
    state = playSequence(state, MUTUAL_CHECK_CYCLE);
    assert.equal(state.moveHistory.length, 4);
    assert.ok(state.moveHistory.every((m) => m.gaveCheck));
    assert.equal(state.status, 'CHECK');
    assert.equal(state.repetitionWarning, null);

    // 3rd occurrence (plies 5..8): MUTUAL_PERPETUAL_CHECK_WARNING
    state = playSequence(state, MUTUAL_CHECK_CYCLE);
    assert.equal(state.status, 'CHECK');
    assert.ok(state.repetitionWarning !== null);
    assert.equal(state.repetitionWarning.type, 'MUTUAL_PERPETUAL_CHECK_WARNING');
    assert.equal(state.repetitionWarning.offendingColor, null);
    assert.equal(state.repetitionWarning.occurrenceCount, 3);
    const mutualWarningRef = state.repetitionWarning;

    // Rotated plies 9..11 preserve exact warning without triggering early unilateral loss
    for (let i = 0; i < 3; i += 1) {
      state = mustMove(state, MUTUAL_CHECK_CYCLE[i]![0], MUTUAL_CHECK_CYCLE[i]![1]);
      assert.equal(state.status, 'CHECK');
      assert.equal(state.repetitionWarning, mutualWarningRef);
    }

    // 4th occurrence (ply 12): DRAW_MUTUAL_REPETITION (never unilateral PERPETUAL_CHECK_LOSS!)
    state = mustMove(state, MUTUAL_CHECK_CYCLE[3]![0], MUTUAL_CHECK_CYCLE[3]![1]);
    assert.equal(state.status, 'DRAW');
    assert.equal(state.resultReason, 'DRAW_MUTUAL_REPETITION');
    assert.equal(state.winner, null);
    assert.equal(state.repetitionWarning, null);
  });
});

describe('M2.4 — D. Dual Independent Move Counters & 100-Half-Move Draw (D3, D4, AR-5)', () => {
  it('updates fenHalfMoveClock and noCaptureHalfMoves independently on normal move, Soldier move, and capture', () => {
    let state = createInitialGameState();

    // Normal piece moves increment both
    state = mustMove(state, { row: 7, col: 7 }, { row: 7, col: 4 });
    state = mustMove(state, { row: 0, col: 7 }, { row: 2, col: 6 });
    assert.equal(state.fenHalfMoveClock, 2);
    assert.equal(state.noCaptureHalfMoves, 2);

    // Soldier non-capture move resets fenHalfMoveClock to 0, increments noCaptureHalfMoves to 3
    state = mustMove(state, { row: 6, col: 0 }, { row: 5, col: 0 });
    assert.equal(state.fenHalfMoveClock, 0);
    assert.equal(state.noCaptureHalfMoves, 3);

    // Black Soldier non-capture move keeps fenHalfMoveClock at 0, increments noCaptureHalfMoves to 4
    state = mustMove(state, { row: 3, col: 8 }, { row: 4, col: 8 });
    assert.equal(state.fenHalfMoveClock, 0);
    assert.equal(state.noCaptureHalfMoves, 4);

    // Normal piece moves diverge further
    state = mustMove(state, { row: 9, col: 0 }, { row: 8, col: 0 });
    state = mustMove(state, { row: 0, col: 8 }, { row: 1, col: 8 });
    assert.equal(state.fenHalfMoveClock, 2);
    assert.equal(state.noCaptureHalfMoves, 6);

    // Capture resets BOTH counters to 0
    state = mustMove(state, { row: 7, col: 4 }, { row: 3, col: 4 });
    assert.equal(state.fenHalfMoveClock, 0);
    assert.equal(state.noCaptureHalfMoves, 0);
  });

  it('stays PLAYING at 99 half-moves and triggers DRAW_MOVE_LIMIT at exact 100 half-moves (even after Soldier resets fenHalfMoveClock)', () => {
    const board = createBoardFromPieces([
      p('RED', 'GENERAL', 9, 3),
      p('BLACK', 'GENERAL', 0, 5),
      p('RED', 'SOLDIER', 6, 0),
      p('BLACK', 'CHARIOT', 4, 8),
    ]);
    let state = createGameStateFromBoard(board, 'RED', {
      fenHalfMoveClock: 10,
      noCaptureHalfMoves: 98,
    });
    assert.equal(state.status, 'PLAYING');

    // Half-move 99: Red Soldier advances -> fenHalfMoveClock resets to 0, noCaptureHalfMoves becomes 99 -> STILL PLAYING!
    state = mustMove(state, { row: 6, col: 0 }, { row: 5, col: 0 });
    assert.equal(state.fenHalfMoveClock, 0);
    assert.equal(state.noCaptureHalfMoves, 99);
    assert.equal(state.status, 'PLAYING');
    assert.equal(state.resultReason, null);

    // Half-move 100: Black Chariot non-capture -> fenHalfMoveClock=1, noCaptureHalfMoves=100 -> DRAW_MOVE_LIMIT!
    state = mustMove(state, { row: 4, col: 8 }, { row: 4, col: 7 });
    assert.equal(state.fenHalfMoveClock, 1);
    assert.equal(state.noCaptureHalfMoves, 100);
    assert.equal(state.status, 'DRAW');
    assert.equal(state.resultReason, 'DRAW_MOVE_LIMIT');
    assert.equal(state.winner, null);
    assert.equal(isMoveLimitDraw(state.noCaptureHalfMoves, state.ruleset), true);
  });

  it('does NOT auto-draw on insufficient material (D4), while agreeDraw ends cleanly with DRAW_AGREED', () => {
    const bareGenerals = createBoardFromPieces([
      p('RED', 'GENERAL', 9, 3),
      p('BLACK', 'GENERAL', 0, 5),
    ]);
    let state = createGameStateFromBoard(bareGenerals, 'RED');
    state = mustMove(state, { row: 9, col: 3 }, { row: 8, col: 3 });
    assert.equal(state.status, 'PLAYING');
    assert.equal(state.resultReason, null);

    const agreed = agreeDraw(state);
    assert.equal(agreed.status, 'DRAW');
    assert.equal(agreed.resultReason, 'DRAW_AGREED');
    assert.equal(agreed.winner, null);
  });

  it('preserves both counters accurately through save/restore and triggers DRAW_MOVE_LIMIT on schedule', () => {
    const board = createBoardFromPieces([
      p('RED', 'GENERAL', 9, 3),
      p('BLACK', 'GENERAL', 0, 5),
      p('RED', 'SOLDIER', 6, 0),
      p('BLACK', 'CHARIOT', 4, 8),
    ]);
    const initial = createGameStateFromBoard(board, 'RED', {
      fenHalfMoveClock: 14,
      noCaptureHalfMoves: 98,
    });

    const snapshot = serializeGameState(initial);
    const restored = restoreGameState(JSON.parse(JSON.stringify(snapshot)));
    assert.equal(restored.fenHalfMoveClock, 14);
    assert.equal(restored.noCaptureHalfMoves, 98);

    // Move 99 (Soldier) -> fenHalfMoveClock=0, noCaptureHalfMoves=99
    let state = mustMove(restored, { row: 6, col: 0 }, { row: 5, col: 0 });
    assert.equal(state.fenHalfMoveClock, 0);
    assert.equal(state.noCaptureHalfMoves, 99);
    assert.equal(state.status, 'PLAYING');

    // Move 100 -> DRAW_MOVE_LIMIT
    state = mustMove(state, { row: 4, col: 8 }, { row: 4, col: 7 });
    assert.equal(state.status, 'DRAW');
    assert.equal(state.resultReason, 'DRAW_MOVE_LIMIT');
  });
});

describe('M2.4 — E. Six-Level Deterministic Termination Priority (AR-4)', () => {
  it('Priority #1: CHECKMATE overrides 100-half-move DRAW_MOVE_LIMIT', () => {
    // Double Chariot mate delivered on half-move #100
    const board = createBoardFromPieces([
      p('RED', 'GENERAL', 9, 5),
      p('BLACK', 'GENERAL', 0, 4),
      p('RED', 'CHARIOT', 1, 0),
      p('RED', 'CHARIOT', 2, 1),
    ]);
    const state = createGameStateFromBoard(board, 'RED', { noCaptureHalfMoves: 99 });
    const next = mustMove(state, { row: 2, col: 1 }, { row: 0, col: 1 });

    assert.equal(next.noCaptureHalfMoves, 100);
    assert.equal(next.status, 'CHECKMATE');
    assert.equal(next.resultReason, 'CHECKMATE');
    assert.equal(next.winner, 'RED');
  });

  it('Priority #2: STALEMATE overrides 100-half-move DRAW_MOVE_LIMIT', () => {
    // Red Chariot slides onto row 1 on half-move #100, stalemating Black General at (0,3) with Red General on file 4
    const board = createBoardFromPieces([
      p('BLACK', 'GENERAL', 0, 3),
      p('RED', 'GENERAL', 9, 4),
      p('RED', 'CHARIOT', 2, 8),
    ]);
    const state = createGameStateFromBoard(board, 'RED', { noCaptureHalfMoves: 99 });
    const next = mustMove(state, { row: 2, col: 8 }, { row: 1, col: 8 });

    assert.equal(next.noCaptureHalfMoves, 100);
    assert.equal(next.status, 'STALEMATE');
    assert.equal(next.resultReason, 'STALEMATE');
    assert.equal(next.winner, 'RED');
  });

  it('Priority #3: DRAW_MUTUAL_REPETITION overrides unilateral loss and 100-half-move DRAW_MOVE_LIMIT', () => {
    // Start at noCaptureHalfMoves = 88 so ply 12 (4th occurrence) lands on EXACT half-move 100!
    let state = createMutualPerpetualCheckState({ noCaptureHalfMoves: 88 });
    state = playSequence(state, MUTUAL_CHECK_CYCLE); // ply 4 -> 92
    state = playSequence(state, MUTUAL_CHECK_CYCLE); // ply 8 -> 96 (warning)
    state = playSequence(state, MUTUAL_CHECK_CYCLE); // ply 12 -> 100 (4th occurrence!)

    assert.equal(state.noCaptureHalfMoves, 100);
    assert.equal(state.status, 'DRAW');
    assert.equal(state.resultReason, 'DRAW_MUTUAL_REPETITION');
    assert.equal(state.winner, null);
  });

  it('Priority #4: PERPETUAL_CHECK_LOSS overrides 100-half-move DRAW_MOVE_LIMIT', () => {
    const board = createBoardFromPieces([
      p('BLACK', 'GENERAL', 0, 4),
      p('RED', 'GENERAL', 9, 3),
      p('RED', 'CHARIOT', 5, 0),
    ]);
    // 1 setup move + 12 loop moves = 13 half-moves -> start at 87 so 4th occurrence hits 100!
    let state = createGameStateFromBoard(board, 'RED', { noCaptureHalfMoves: 87 });
    state = mustMove(state, { row: 5, col: 0 }, { row: 5, col: 4 }); // 88

    const checkLoop: readonly (readonly [Coord, Coord])[] = [
      [{ row: 0, col: 4 }, { row: 0, col: 5 }],
      [{ row: 5, col: 4 }, { row: 5, col: 5 }],
      [{ row: 0, col: 5 }, { row: 0, col: 4 }],
      [{ row: 5, col: 5 }, { row: 5, col: 4 }],
    ];
    state = playSequence(state, checkLoop); // 92
    state = playSequence(state, checkLoop); // 96 (warning)
    state = playSequence(state, checkLoop); // 100 (4th occurrence!)

    assert.equal(state.noCaptureHalfMoves, 100);
    assert.equal(state.status, 'PERPETUAL_CHECK_LOSS');
    assert.equal(state.resultReason, 'PERPETUAL_CHECK_LOSS');
    assert.equal(state.winner, 'BLACK');
  });

  it('Priority #5: DRAW_REPETITION overrides 100-half-move DRAW_MOVE_LIMIT', () => {
    // 12 moves in 3 repeats -> start at 88 so 4th neutral occurrence lands on exact half-move 100!
    let state = createNeutralLoopState({ noCaptureHalfMoves: 88 });
    state = playSequence(state, NEUTRAL_CYCLE_X); // 92
    state = playSequence(state, NEUTRAL_CYCLE_X); // 96 (warning)
    state = playSequence(state, NEUTRAL_CYCLE_X); // 100 (4th occurrence!)

    assert.equal(state.noCaptureHalfMoves, 100);
    assert.equal(state.status, 'DRAW');
    assert.equal(state.resultReason, 'DRAW_REPETITION');
    assert.equal(state.winner, null);
  });

  it('verifies all 6 priority levels in resolveGameOutcome and enforces single-result immutability', () => {
    const playingEval: BoardStatusEvaluation = {
      status: 'PLAYING',
      winner: null,
      resultReason: null,
      inCheckColor: null,
      checkingPieces: [],
    };
    const checkmateEval: BoardStatusEvaluation = {
      status: 'CHECKMATE',
      winner: 'RED',
      resultReason: 'CHECKMATE',
      inCheckColor: 'BLACK',
      checkingPieces: [],
    };
    const stalemateEval: BoardStatusEvaluation = {
      status: 'STALEMATE',
      winner: 'RED',
      resultReason: 'STALEMATE',
      inCheckColor: null,
      checkingPieces: [],
    };
    const makeRep = (
      reason: 'DRAW_MUTUAL_REPETITION' | 'PERPETUAL_CHECK_LOSS' | 'DRAW_REPETITION'
    ): RepetitionEvaluation => ({
      cycle: null,
      occurrenceCount: 4,
      isNewOccurrence: true,
      warning: null,
      warningEmitted: false,
      terminalOutcome:
        reason === 'PERPETUAL_CHECK_LOSS'
          ? {
              status: 'PERPETUAL_CHECK_LOSS',
              resultReason: 'PERPETUAL_CHECK_LOSS',
              winner: 'BLACK',
              offendingColor: 'RED',
            }
          : {
              status: 'DRAW',
              resultReason: reason,
              winner: null,
              offendingColor: null,
            },
      nextCycleCounts: {},
      nextCycleLastCountedPly: {},
    });

    // 1. CHECKMATE > everything
    assert.equal(
      resolveGameOutcome(checkmateEval, makeRep('DRAW_MUTUAL_REPETITION'), 100, DEFAULT_RULESET_CONFIG).resultReason,
      'CHECKMATE'
    );
    // 2. STALEMATE > repetition & move limit
    assert.equal(
      resolveGameOutcome(stalemateEval, makeRep('DRAW_MUTUAL_REPETITION'), 100, DEFAULT_RULESET_CONFIG).resultReason,
      'STALEMATE'
    );
    // 3. DRAW_MUTUAL_REPETITION > move limit
    assert.equal(
      resolveGameOutcome(playingEval, makeRep('DRAW_MUTUAL_REPETITION'), 100, DEFAULT_RULESET_CONFIG).resultReason,
      'DRAW_MUTUAL_REPETITION'
    );
    // 4. PERPETUAL_CHECK_LOSS > move limit
    assert.equal(
      resolveGameOutcome(playingEval, makeRep('PERPETUAL_CHECK_LOSS'), 100, DEFAULT_RULESET_CONFIG).resultReason,
      'PERPETUAL_CHECK_LOSS'
    );
    // 5. DRAW_REPETITION > move limit
    assert.equal(
      resolveGameOutcome(playingEval, makeRep('DRAW_REPETITION'), 100, DEFAULT_RULESET_CONFIG).resultReason,
      'DRAW_REPETITION'
    );
    // 6. DRAW_MOVE_LIMIT when no higher condition holds
    assert.equal(
      resolveGameOutcome(playingEval, null, 100, DEFAULT_RULESET_CONFIG).resultReason,
      'DRAW_MOVE_LIMIT'
    );

    // Single-result guarantee: once a game ends, subsequent moves/resign/agreeDraw cannot change the result
    let finished = createNeutralLoopState({ noCaptureHalfMoves: 99 });
    finished = mustMove(finished, { row: 5, col: 0 }, { row: 5, col: 1 });
    assert.equal(finished.resultReason, 'DRAW_MOVE_LIMIT');

    const rejected = applyMove(finished, { row: 4, col: 8 }, { row: 4, col: 7 });
    assert.equal(rejected.ok, false);
    if (!rejected.ok) {
      assert.equal(rejected.reason, 'GAME_OVER');
      assert.equal(rejected.code, 'GAME_003');
    }
    assert.equal(resignGame(finished, 'RED'), finished);
    assert.equal(agreeDraw(finished), finished);
  });
});

describe('M2.4 — F. Immutability, Mid-Cycle Persistence & Long-History Performance', () => {
  it('invalid moves do NOT update counters, repetition history, or mutate original GameState', () => {
    let state = createNeutralLoopState();
    state = playSequence(state, NEUTRAL_CYCLE_X); // 2nd
    state = playSequence(state, NEUTRAL_CYCLE_X); // 3rd (warning active)

    const beforeSnapshot = JSON.stringify(serializeGameState(state));

    // Attempt several invalid moves: wrong turn, illegal diagonal Chariot, out-of-bounds, empty square
    const invalidAttempts: readonly (readonly [Coord, Coord])[] = [
      [{ row: 4, col: 8 }, { row: 4, col: 7 }], // wrong turn (Black)
      [{ row: 5, col: 0 }, { row: 6, col: 1 }], // illegal diagonal Chariot
      [{ row: 5, col: 0 }, { row: -1, col: 0 }], // out of bounds
      [{ row: 5, col: 5 }, { row: 5, col: 6 }], // empty origin
    ];

    for (const [from, to] of invalidAttempts) {
      const res = applyMove(state, from, to);
      assert.equal(res.ok, false);
    }

    assert.equal(JSON.stringify(serializeGameState(state)), beforeSnapshot);
    assert.equal(state.fenHalfMoveClock, 8);
    assert.equal(state.noCaptureHalfMoves, 8);
    assert.equal(state.moveHistory.length, 8);
    assert.equal(state.positionHistory.length, 9);
    assert.equal(state.repetitionWarning?.type, 'REPETITION_DRAW_WARNING');
  });

  it('save/restore mid-cycle (right after warning and mid-rotation) continues repetition detection accurately', () => {
    const board = createBoardFromPieces([
      p('BLACK', 'GENERAL', 0, 4),
      p('RED', 'GENERAL', 9, 3),
      p('RED', 'CHARIOT', 5, 0),
    ]);
    let state = createGameStateFromBoard(board, 'RED');
    state = mustMove(state, { row: 5, col: 0 }, { row: 5, col: 4 }); // setup check

    const checkLoop: readonly (readonly [Coord, Coord])[] = [
      [{ row: 0, col: 4 }, { row: 0, col: 5 }],
      [{ row: 5, col: 4 }, { row: 5, col: 5 }],
      [{ row: 0, col: 5 }, { row: 0, col: 4 }],
      [{ row: 5, col: 5 }, { row: 5, col: 4 }],
    ];

    state = playSequence(state, checkLoop); // 2nd
    state = playSequence(state, checkLoop); // 3rd -> PERPETUAL_CHECK_WARNING
    assert.equal(state.repetitionWarning?.type, 'PERPETUAL_CHECK_WARNING');

    // Advance 1 rotated ply inside occurrence 3, THEN save & restore via JSON
    state = mustMove(state, checkLoop[0]![0], checkLoop[0]![1]);
    assert.equal(state.repetitionWarning?.type, 'PERPETUAL_CHECK_WARNING');

    const snapshotJson = JSON.stringify(serializeGameState(state));
    const restored = restoreGameState(JSON.parse(snapshotJson) as GameStateSnapshot);

    assert.equal(restored.fenHalfMoveClock, state.fenHalfMoveClock);
    assert.equal(restored.noCaptureHalfMoves, state.noCaptureHalfMoves);
    assert.deepEqual(restored.cycleCounts, state.cycleCounts);
    assert.deepEqual(restored.cycleLastCountedPly, state.cycleLastCountedPly);
    assert.deepEqual(restored.repetitionWarning, state.repetitionWarning);

    // Remaining 2 rotated plies preserve warning (must NOT trigger loss early!)
    let resumed = mustMove(restored, checkLoop[1]![0], checkLoop[1]![1]);
    assert.equal(resumed.status, 'CHECK');
    assert.equal(resumed.repetitionWarning?.type, 'PERPETUAL_CHECK_WARNING');

    resumed = mustMove(resumed, checkLoop[2]![0], checkLoop[2]![1]);
    assert.equal(resumed.status, 'PLAYING');
    assert.equal(resumed.repetitionWarning?.type, 'PERPETUAL_CHECK_WARNING');

    // Closing ply reaches exact 4th occurrence -> PERPETUAL_CHECK_LOSS!
    resumed = mustMove(resumed, checkLoop[3]![0], checkLoop[3]![1]);
    assert.equal(resumed.status, 'PERPETUAL_CHECK_LOSS');
    assert.equal(resumed.resultReason, 'PERPETUAL_CHECK_LOSS');
    assert.equal(resumed.winner, 'BLACK');

    // Also verify backward-compatible restore when legacy snapshot omits cycleLastCountedPly
    const legacySnapshot: GameStateSnapshot = {
      ...serializeGameState(state),
      cycleLastCountedPly: undefined,
    };
    const restoredLegacy = restoreGameState(legacySnapshot);
    assert.deepEqual(restoredLegacy.cycleLastCountedPly, state.cycleLastCountedPly);
  });

  it('maintains fast repetition detection performance on long move histories (300+ plies)', () => {
    const customRuleset: RuleSetConfig = {
      ...DEFAULT_RULESET_CONFIG,
      maxNonCaptureHalfMoves: 500,
    };
    const board = createBoardFromPieces([
      p('RED', 'GENERAL', 9, 3),
      p('BLACK', 'GENERAL', 0, 5),
      p('RED', 'CHARIOT', 5, 0),
      p('BLACK', 'CHARIOT', 4, 8),
    ]);
    let state = createGameStateFromBoard(board, 'RED', { ruleset: customRuleset });

    // Coprime orthogonal tours (period 20 for Red on rows 5..8 cols 0..4; period 17 for Black on rows 1..4 cols 4..8)
    // Guarantees 0 checks, 0 captures, and 0 repeats across 300+ plies, followed by an exact cycle at the end!
    const redTour: readonly Coord[] = [
      { row: 5, col: 0 }, { row: 5, col: 1 }, { row: 5, col: 2 }, { row: 5, col: 3 }, { row: 5, col: 4 },
      { row: 6, col: 4 }, { row: 6, col: 3 }, { row: 6, col: 2 }, { row: 6, col: 1 }, { row: 6, col: 0 },
      { row: 7, col: 0 }, { row: 7, col: 1 }, { row: 7, col: 2 }, { row: 7, col: 3 }, { row: 7, col: 4 },
      { row: 8, col: 4 }, { row: 8, col: 3 }, { row: 8, col: 2 }, { row: 8, col: 1 }, { row: 8, col: 0 },
    ];
    const blackTour: readonly Coord[] = [
      { row: 4, col: 8 }, { row: 4, col: 7 }, { row: 4, col: 6 }, { row: 4, col: 5 }, { row: 4, col: 4 },
      { row: 3, col: 4 }, { row: 3, col: 5 }, { row: 3, col: 6 }, { row: 3, col: 7 }, { row: 3, col: 8 },
      { row: 2, col: 8 }, { row: 2, col: 7 }, { row: 2, col: 6 }, { row: 2, col: 5 }, { row: 2, col: 4 },
      { row: 1, col: 4 }, { row: 1, col: 8 },
    ];

    const startMs = Date.now();
    let redIdx = 0;
    let blackIdx = 0;

    // 160 full moves = 320 unique plies
    for (let step = 0; step < 160; step += 1) {
      const nextRedIdx = (redIdx + 1) % redTour.length;
      state = mustMove(state, redTour[redIdx]!, redTour[nextRedIdx]!);
      redIdx = nextRedIdx;

      const nextBlackIdx = (blackIdx + 1) % blackTour.length;
      state = mustMove(state, blackTour[blackIdx]!, blackTour[nextBlackIdx]!);
      blackIdx = nextBlackIdx;
    }

    assert.equal(state.moveHistory.length, 320);
    assert.equal(state.status, 'PLAYING');

    // Now play a 4-ply repeating cycle at ply 321..332 to verify long-history cycle detection speed & accuracy
    const rFrom = redTour[redIdx]!;
    const rAlt = redTour[(redIdx + 1) % redTour.length]!;
    const bFrom = blackTour[blackIdx]!;
    const bAlt = blackTour[(blackIdx + 1) % blackTour.length]!;
    const lateCycle: readonly (readonly [Coord, Coord])[] = [
      [rFrom, rAlt],
      [bFrom, bAlt],
      [rAlt, rFrom],
      [bAlt, bFrom],
    ];

    state = playSequence(state, lateCycle); // 2nd
    state = playSequence(state, lateCycle); // 3rd -> warning
    assert.equal(state.repetitionWarning?.type, 'REPETITION_DRAW_WARNING');
    state = playSequence(state, lateCycle); // 4th -> DRAW_REPETITION
    assert.equal(state.status, 'DRAW');
    assert.equal(state.resultReason, 'DRAW_REPETITION');

    const elapsedMs = Date.now() - startMs;
    assert.ok(elapsedMs < 1500, `Expected 332-ply evaluation + cycle detection < 1500ms, took ${elapsedMs}ms`);
  });

  it('loads standalone FEN with fenHalfMoveClock preserved and noCaptureHalfMoves defaulted to 0', () => {
    const state = createGameStateFromFen(
      'rheakaehr/9/1c5c1/p1p1p1p1p/9/9/P1P1P1P1P/1C5C1/9/RHEAKAEHR w - - 22 30'
    );
    assert.equal(state.fenHalfMoveClock, 22);
    assert.equal(state.noCaptureHalfMoves, 0);
    assert.equal(state.fullMoveNumber, 30);
    assert.deepEqual(state.cycleCounts, {});
    assert.deepEqual(state.cycleLastCountedPly, {});
  });
});

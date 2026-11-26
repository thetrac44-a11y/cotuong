import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  BOARD_COLS,
  BOARD_ROWS,
  DEFAULT_RULESET_CONFIG,
  INITIAL_PIECE_COUNT,
  INITIAL_XIANGQI_FEN,
  FenParseError,
  applyMove,
  countPieces,
  createEmptyBoard,
  createGameStateFromFen,
  createInitialBoard,
  createInitialGameState,
  findGeneral,
  getPieceAt,
  getPlacedPieces,
  getPositionKey,
  normalizeFen,
  parseFen,
  restoreGameState,
  serializeBoardPlacement,
  serializeFen,
  serializeGameState,
} from '../src/index.ts';

describe('M2.1 — 9x10 Board State & 32-Piece Initialization', () => {
  it('creates an exact 10-row by 9-column empty board', () => {
    const empty = createEmptyBoard();
    assert.equal(empty.length, BOARD_ROWS);
    assert.equal(BOARD_ROWS, 10);
    assert.equal(BOARD_COLS, 9);
    for (const row of empty) {
      assert.equal(row.length, BOARD_COLS);
      assert.ok(row.every((cell) => cell === null));
    }
    assert.equal(countPieces(empty), 0);
  });

  it('initializes all 32 pieces in official Xiangqi starting coordinates (16 Red, 16 Black)', () => {
    const board = createInitialBoard();
    assert.equal(countPieces(board), INITIAL_PIECE_COUNT);
    assert.equal(countPieces(board, 'RED'), 16);
    assert.equal(countPieces(board, 'BLACK'), 16);

    // Verify Black back rank (row 0)
    assert.equal(getPieceAt(board, 0, 0)?.role, 'CHARIOT');
    assert.equal(getPieceAt(board, 0, 1)?.role, 'HORSE');
    assert.equal(getPieceAt(board, 0, 2)?.role, 'ELEPHANT');
    assert.equal(getPieceAt(board, 0, 3)?.role, 'ADVISOR');
    assert.equal(getPieceAt(board, 0, 4)?.role, 'GENERAL');
    assert.equal(getPieceAt(board, 0, 5)?.role, 'ADVISOR');
    assert.equal(getPieceAt(board, 0, 6)?.role, 'ELEPHANT');
    assert.equal(getPieceAt(board, 0, 7)?.role, 'HORSE');
    assert.equal(getPieceAt(board, 0, 8)?.role, 'CHARIOT');

    // Verify Black cannons (row 2) and soldiers (row 3)
    assert.equal(getPieceAt(board, 2, 1)?.role, 'CANNON');
    assert.equal(getPieceAt(board, 2, 7)?.role, 'CANNON');
    for (const col of [0, 2, 4, 6, 8]) {
      assert.equal(getPieceAt(board, 3, col)?.role, 'SOLDIER');
      assert.equal(getPieceAt(board, 3, col)?.color, 'BLACK');
    }

    // Verify empty river ranks (rows 4 and 5)
    for (let col = 0; col < BOARD_COLS; col += 1) {
      assert.equal(getPieceAt(board, 4, col), null);
      assert.equal(getPieceAt(board, 5, col), null);
    }

    // Verify Red soldiers (row 6), cannons (row 7), and back rank (row 9)
    for (const col of [0, 2, 4, 6, 8]) {
      assert.equal(getPieceAt(board, 6, col)?.role, 'SOLDIER');
      assert.equal(getPieceAt(board, 6, col)?.color, 'RED');
    }
    assert.equal(getPieceAt(board, 7, 1)?.role, 'CANNON');
    assert.equal(getPieceAt(board, 7, 7)?.role, 'CANNON');
    assert.equal(getPieceAt(board, 9, 0)?.role, 'CHARIOT');
    assert.equal(getPieceAt(board, 9, 1)?.role, 'HORSE');
    assert.equal(getPieceAt(board, 9, 2)?.role, 'ELEPHANT');
    assert.equal(getPieceAt(board, 9, 3)?.role, 'ADVISOR');
    assert.equal(getPieceAt(board, 9, 4)?.role, 'GENERAL');
    assert.equal(getPieceAt(board, 9, 5)?.role, 'ADVISOR');
    assert.equal(getPieceAt(board, 9, 6)?.role, 'ELEPHANT');
    assert.equal(getPieceAt(board, 9, 7)?.role, 'HORSE');
    assert.equal(getPieceAt(board, 9, 8)?.role, 'CHARIOT');

    assert.deepEqual(findGeneral(board, 'BLACK'), { row: 0, col: 4 });
    assert.deepEqual(findGeneral(board, 'RED'), { row: 9, col: 4 });

    // Out-of-bounds reads return null safely
    assert.equal(getPieceAt(board, -1, 0), null);
    assert.equal(getPieceAt(board, 10, 0), null);
    assert.equal(getPieceAt(board, 0, 9), null);
  });

  it('initializes GameState with canonical WXF FEN, Red first, and zeroed independent counters', () => {
    const state = createInitialGameState();

    assert.equal(state.currentPlayer, 'RED');
    assert.equal(state.status, 'PLAYING');
    assert.equal(state.winner, null);
    assert.equal(state.resultReason, null);
    assert.equal(state.repetitionWarning, null);
    assert.equal(state.fenHalfMoveClock, 0);
    assert.equal(state.noCaptureHalfMoves, 0);
    assert.equal(state.fullMoveNumber, 1);
    assert.equal(
      state.fen,
      'rheakaehr/9/1c5c1/p1p1p1p1p/9/9/P1P1P1P1P/1C5C1/9/RHEAKAEHR w - - 0 1'
    );
    assert.equal(state.fen, INITIAL_XIANGQI_FEN);
    assert.equal(state.positionHistory.length, 1);
    assert.equal(state.positionCounts[getPositionKey(state.board, 'RED')], 1);
    assert.deepEqual(state.ruleset, DEFAULT_RULESET_CONFIG);
  });
});

describe('M2.1 — Canonical WXF Xiangqi FEN Parsing, Export & Alias Normalization (D6)', () => {
  it('exports the initial board to exact canonical WXF FEN and round-trips without changing board placement', () => {
    const initialBoard = createInitialBoard();
    const exported = serializeFen(initialBoard, 'RED');
    assert.equal(
      exported,
      'rheakaehr/9/1c5c1/p1p1p1p1p/9/9/P1P1P1P1P/1C5C1/9/RHEAKAEHR w - - 0 1'
    );

    const parsed = parseFen(exported);
    assert.equal(parsed.currentPlayer, 'RED');
    assert.equal(parsed.fenHalfMoveClock, 0);
    assert.equal(parsed.fullMoveNumber, 1);
    assert.equal(parsed.canonicalFen, INITIAL_XIANGQI_FEN);
    assert.equal(serializeBoardPlacement(parsed.board), serializeBoardPlacement(initialBoard));

    // Compare structural piece positions/colors/roles independently of persistent piece IDs
    const stripIds = (pieces: ReturnType<typeof getPlacedPieces>) =>
      pieces.map(({ row, col, color, role, hanzi, vietnameseName }) => ({
        row,
        col,
        color,
        role,
        hanzi,
        vietnameseName,
      }));
    assert.deepEqual(stripIds(getPlacedPieces(parsed.board)), stripIds(getPlacedPieces(initialBoard)));
  });

  it('does not depend on persistent piece IDs across a mid-game FEN round-trip, while snapshot save/restore preserves IDs separately', () => {
    let state = createInitialGameState();
    // Move right Red Cannon (r-c-2) from (7,7) up to (4,7) — now ABOVE left Red Cannon (r-c-1) at (7,1)
    const moved = applyMove(state, { row: 7, col: 7 }, { row: 4, col: 7 });
    assert.equal(moved.ok, true);
    if (!moved.ok) return;
    state = moved.state;
    assert.equal(getPieceAt(state.board, 4, 7)?.id, 'r-c-2');
    assert.equal(getPieceAt(state.board, 7, 1)?.id, 'r-c-1');

    // 1. Standalone FEN round-trip: FEN does NOT store persistent IDs, yet board semantics & legal moves remain intact
    const fromFen = createGameStateFromFen(state.fen);
    assert.equal(serializeBoardPlacement(fromFen.board), serializeBoardPlacement(state.board));
    assert.equal(fromFen.fen, state.fen);
    assert.equal(getPieceAt(fromFen.board, 4, 7)?.role, 'CANNON');
    assert.equal(getPieceAt(fromFen.board, 4, 7)?.color, 'RED');
    const blackReply = applyMove(fromFen, { row: 2, col: 1 }, { row: 2, col: 4 });
    assert.equal(blackReply.ok, true);

    // 2. Full GameStateSnapshot save/restore stores pieces separately and preserves persistent IDs matching moveHistory
    const snapshot = serializeGameState(state);
    const restored = restoreGameState(JSON.parse(JSON.stringify(snapshot)));
    assert.equal(getPieceAt(restored.board, 4, 7)?.id, 'r-c-2');
    assert.equal(getPieceAt(restored.board, 7, 1)?.id, 'r-c-1');
    assert.equal(restored.lastMove?.piece.id, 'r-c-2');
  });

  it('accepts N/n (Horse), B/b (Elephant), and r (Red turn) aliases and ALWAYS normalizes output to canonical WXF', () => {
    const legacyAliasFen =
      'rnbakabnr/9/1c5c1/p1p1p1p1p/9/9/P1P1P1P1P/1C5C1/9/RNBAKABNR r - - 4 12';
    const parsed = parseFen(legacyAliasFen);

    assert.equal(parsed.currentPlayer, 'RED');
    assert.equal(parsed.fenHalfMoveClock, 4);
    assert.equal(parsed.fullMoveNumber, 12);

    // Aliases mapped to proper Xiangqi roles
    assert.equal(getPieceAt(parsed.board, 0, 1)?.role, 'HORSE');
    assert.equal(getPieceAt(parsed.board, 0, 2)?.role, 'ELEPHANT');
    assert.equal(getPieceAt(parsed.board, 9, 1)?.role, 'HORSE');
    assert.equal(getPieceAt(parsed.board, 9, 2)?.role, 'ELEPHANT');

    // Exported canonical FEN always uses WXF letters H/E and w/b
    assert.equal(
      parsed.canonicalFen,
      'rheakaehr/9/1c5c1/p1p1p1p1p/9/9/P1P1P1P1P/1C5C1/9/RHEAKAEHR w - - 4 12'
    );
    assert.equal(
      normalizeFen(legacyAliasFen),
      'rheakaehr/9/1c5c1/p1p1p1p1p/9/9/P1P1P1P1P/1C5C1/9/RHEAKAEHR w - - 4 12'
    );
  });

  it('supports compact 2-field FEN and Black-to-move mid-game round-trip', () => {
    const midGameFen = '4k4/9/1c5c1/9/4H4/9/9/4C4/9/4K4 b - - 7 23';
    const parsed = parseFen(midGameFen);

    assert.equal(parsed.currentPlayer, 'BLACK');
    assert.equal(parsed.fenHalfMoveClock, 7);
    assert.equal(parsed.fullMoveNumber, 23);
    assert.equal(countPieces(parsed.board), 6);
    assert.equal(getPieceAt(parsed.board, 4, 4)?.role, 'HORSE');
    assert.equal(getPieceAt(parsed.board, 4, 4)?.color, 'RED');
    assert.equal(
      serializeFen(parsed.board, parsed.currentPlayer, {
        fenHalfMoveClock: parsed.fenHalfMoveClock,
        fullMoveNumber: parsed.fullMoveNumber,
      }),
      midGameFen
    );

    const compact = parseFen('4k4/9/9/9/9/9/9/9/9/4K4 r');
    assert.equal(compact.currentPlayer, 'RED');
    assert.equal(compact.fenHalfMoveClock, 0);
    assert.equal(compact.fullMoveNumber, 1);
    assert.equal(compact.canonicalFen, '4k4/9/9/9/9/9/9/9/9/4K4 w - - 0 1');
    assert.equal(serializeBoardPlacement(compact.board), '4k4/9/9/9/9/9/9/9/9/4K4');
  });

  it('rejects malformed Xiangqi FEN strings cleanly with FenParseError', () => {
    const badFens = [
      '',
      'rheakaehr/9/1c5c1', // wrong field & rank count
      'rheakaehr/9/1c5c1/p1p1p1p1p/9/9/P1P1P1P1P/1C5C1/9 w - - 0 1', // only 9 ranks
      'rheakaehr/8/1c5c1/p1p1p1p1p/9/9/P1P1P1P1P/1C5C1/9/RHEAKAEHR w - - 0 1', // rank width 8 != 9
      'rheakaehr/9/1c5c1/p1p1p1p1p/9/9/P1P1P1P1P/1C5C1/9/RHEAQAEHR w - - 0 1', // invalid piece Q (Western Queen)
      'rheakaehr/9/1c5c1/p1p1p1p1p/9/9/P1P1P1P1P/1C5C1/9/RHEAKAEHR x - - 0 1', // invalid turn token
      'rheaaehr1/9/1c5c1/p1p1p1p1p/9/9/P1P1P1P1P/1C5C1/9/RHEAKAEHR w - - 0 1', // missing Black General
      'k8/9/9/9/9/9/9/9/9/4K4 w - - 0 1', // Black General outside palace
      '4k4/9/9/9/9/9/9/9/9/4K4 w - - -1 1', // negative halfmove clock
      '4k4/9/9/9/9/9/9/9/9/4K4 w - - 0 0', // fullMoveNumber < 1
      '4k4/9/9/9/9/9/9/9/9/4K4 w K - 0 1', // non-dash Western castling field
    ];

    for (const invalid of badFens) {
      let threw = false;
      try {
        parseFen(invalid);
      } catch (err) {
        threw = err instanceof FenParseError;
      }
      assert.equal(threw, true, `Expected FenParseError for FEN: "${invalid}"`);
    }
  });
});

describe('M2.1 — Independent Move Counters (fenHalfMoveClock vs noCaptureHalfMoves, AR-5)', () => {
  it('loads standalone FEN with fenHalfMoveClock from FEN field 5 and defaults noCaptureHalfMoves to 0', () => {
    const fen = 'rheakaehr/9/1c5c1/p1p1p1p1p/9/9/P1P1P1P1P/1C5C1/9/RHEAKAEHR w - - 18 25';
    const state = createGameStateFromFen(fen);

    assert.equal(state.fenHalfMoveClock, 18);
    assert.equal(state.noCaptureHalfMoves, 0);
    assert.equal(state.fullMoveNumber, 25);
    assert.equal(state.fen, fen);

    // Explicit metadata overrides noCaptureHalfMoves without modifying fenHalfMoveClock
    const withMeta = createGameStateFromFen(fen, { noCaptureHalfMoves: 44 });
    assert.equal(withMeta.fenHalfMoveClock, 18);
    assert.equal(withMeta.noCaptureHalfMoves, 44);
    assert.equal(withMeta.fen, fen);
  });

  it('Soldier move resets fenHalfMoveClock to 0 while incrementing noCaptureHalfMoves, and capture resets BOTH', () => {
    let state = createInitialGameState();

    // Move 1 (Red Cannon non-capture): both increment to 1
    const r1 = applyMove(state, { row: 7, col: 7 }, { row: 7, col: 4 });
    assert.equal(r1.ok, true);
    if (!r1.ok) return;
    state = r1.state;
    assert.equal(state.fenHalfMoveClock, 1);
    assert.equal(state.noCaptureHalfMoves, 1);

    // Move 2 (Black Horse non-capture): both increment to 2
    const r2 = applyMove(state, { row: 0, col: 7 }, { row: 2, col: 6 });
    assert.equal(r2.ok, true);
    if (!r2.ok) return;
    state = r2.state;
    assert.equal(state.fenHalfMoveClock, 2);
    assert.equal(state.noCaptureHalfMoves, 2);
    assert.equal(state.fullMoveNumber, 2);

    // Move 3 (Red Soldier push — non-capture): fenHalfMoveClock resets to 0, noCaptureHalfMoves increments to 3!
    const r3 = applyMove(state, { row: 6, col: 0 }, { row: 5, col: 0 });
    assert.equal(r3.ok, true);
    if (!r3.ok) return;
    state = r3.state;
    assert.equal(state.fenHalfMoveClock, 0);
    assert.equal(state.noCaptureHalfMoves, 3);
    assert.ok(state.fen.endsWith(' b - - 0 2'));

    // Move 4 (Black Cannon non-capture): fenHalfMoveClock=1, noCaptureHalfMoves=4
    const r4 = applyMove(state, { row: 2, col: 1 }, { row: 2, col: 2 });
    assert.equal(r4.ok, true);
    if (!r4.ok) return;
    state = r4.state;
    assert.equal(state.fenHalfMoveClock, 1);
    assert.equal(state.noCaptureHalfMoves, 4);

    // Move 5 (Red Cannon captures Black Soldier at (3,4)): BOTH reset to 0!
    const r5 = applyMove(state, { row: 7, col: 4 }, { row: 3, col: 4 });
    assert.equal(r5.ok, true);
    if (!r5.ok) return;
    state = r5.state;
    assert.equal(state.fenHalfMoveClock, 0);
    assert.equal(state.noCaptureHalfMoves, 0);
    assert.ok(state.fen.endsWith(' b - - 0 3'));
  });

  it('preserves BOTH independent counters accurately through save and restore snapshots', () => {
    const state = createGameStateFromFen(
      'rheakaehr/9/1c5c1/p1p1p1p1p/9/9/P1P1P1P1P/1C5C1/9/RHEAKAEHR b - - 4 19',
      { noCaptureHalfMoves: 37 }
    );

    const snapshot = serializeGameState(state);
    const jsonRoundTrip = JSON.parse(JSON.stringify(snapshot));
    const restored = restoreGameState(jsonRoundTrip);

    assert.equal(restored.fenHalfMoveClock, 4);
    assert.equal(restored.noCaptureHalfMoves, 37);
    assert.equal(restored.fullMoveNumber, 19);
    assert.equal(restored.currentPlayer, 'BLACK');
    assert.equal(
      restored.fen,
      'rheakaehr/9/1c5c1/p1p1p1p1p/9/9/P1P1P1P1P/1C5C1/9/RHEAKAEHR b - - 4 19'
    );
    assert.deepEqual(getPlacedPieces(restored.board), getPlacedPieces(state.board));
  });
});

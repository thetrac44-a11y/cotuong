import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  agreeDraw,
  applyMove,
  areGeneralsFacing,
  createBoardFromPieces,
  createGameStateFromBoard,
  createInitialGameState,
  getLegalMovesForSquare,
  getPlacedPieces,
  isCheckmate,
  isInCheck,
  isStalemate,
  resignGame,
  type Coord,
  type PieceColor,
  type PieceRole,
  type PlacedPiece,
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
    id: id ?? `${color[0]}-${role[0]}-${seq++}`,
    color,
    role,
    hanzi: role[0] ?? 'X',
    vietnameseName: `${role} ${color}`,
    row,
    col,
  };
}

function hasMove(moves: readonly Coord[], row: number, col: number): boolean {
  return moves.some((m) => m.row === row && m.col === col);
}

describe('Xiangqi Engine — Initial Setup & Turn System', () => {
  it('starts with 32 pieces and Red to move first', () => {
    const state = createInitialGameState();
    assert.equal(getPlacedPieces(state.board).length, 32);
    assert.equal(state.currentPlayer, 'RED');
    assert.equal(state.status, 'PLAYING');
    assert.equal(state.moveHistory.length, 0);
  });

  it('enforces alternating RED -> BLACK -> RED turns and rejects wrong-turn moves', () => {
    const s0 = createInitialGameState();
    // Black tries to move first
    const wrong = applyMove(s0, { row: 3, col: 0 }, { row: 4, col: 0 });
    assert.equal(wrong.ok, false);
    if (!wrong.ok) assert.equal(wrong.reason, 'WRONG_TURN');

    // Red central cannon P2-5: (7,7) -> (7,4)
    const r1 = applyMove(s0, { row: 7, col: 7 }, { row: 7, col: 4 });
    assert.equal(r1.ok, true);
    if (!r1.ok) return;
    assert.equal(r1.state.currentPlayer, 'BLACK');
    assert.equal(r1.state.moveHistory.length, 1);

    // Black horse (0,7) -> (2,6)
    const r2 = applyMove(r1.state, { row: 0, col: 7 }, { row: 2, col: 6 });
    assert.equal(r2.ok, true);
    if (!r2.ok) return;
    assert.equal(r2.state.currentPlayer, 'RED');
    assert.equal(r2.state.moveHistory.length, 2);
  });
});

describe('Xiangqi Engine — Piece Movement & Blocking Rules', () => {
  it('General moves 1 step orthogonally inside the 3x3 palace only', () => {
    const board = createBoardFromPieces([
      p('RED', 'GENERAL', 9, 4),
      p('BLACK', 'GENERAL', 0, 3),
      p('BLACK', 'ADVISOR', 1, 3), // blocks file 3 so Flying General does not restrict (9,3)
    ]);
    const moves = getLegalMovesForSquare(board, { row: 9, col: 4 });
    assert.equal(moves.length, 3); // (8,4), (9,3), (9,5) — cannot leave palace or move diagonally
    assert.ok(hasMove(moves, 8, 4));
    assert.ok(hasMove(moves, 9, 3));
    assert.ok(hasMove(moves, 9, 5));
    assert.ok(!hasMove(moves, 8, 3));

    // At palace corner (7,3), cannot leave row 6 or col 2
    const cornerBoard = createBoardFromPieces([
      p('RED', 'GENERAL', 7, 3),
      p('BLACK', 'GENERAL', 0, 5),
    ]);
    const cornerMoves = getLegalMovesForSquare(cornerBoard, { row: 7, col: 3 });
    assert.equal(cornerMoves.length, 2);
    assert.ok(hasMove(cornerMoves, 8, 3));
    assert.ok(hasMove(cornerMoves, 7, 4));
  });

  it('Advisor moves 1 step diagonally inside the 3x3 palace only', () => {
    const board = createBoardFromPieces([
      p('RED', 'GENERAL', 9, 4),
      p('BLACK', 'GENERAL', 0, 3),
      p('RED', 'ADVISOR', 8, 4),
    ]);
    const moves = getLegalMovesForSquare(board, { row: 8, col: 4 });
    assert.equal(moves.length, 4);
    assert.ok(hasMove(moves, 7, 3));
    assert.ok(hasMove(moves, 7, 5));
    assert.ok(hasMove(moves, 9, 3));
    assert.ok(hasMove(moves, 9, 5));

    // Corner advisor at (7,3) can ONLY move back to center (8,4)
    const cornerBoard = createBoardFromPieces([
      p('RED', 'GENERAL', 9, 4),
      p('BLACK', 'GENERAL', 0, 3),
      p('RED', 'ADVISOR', 7, 3),
    ]);
    const cornerMoves = getLegalMovesForSquare(cornerBoard, { row: 7, col: 3 });
    assert.equal(cornerMoves.length, 1);
    assert.ok(hasMove(cornerMoves, 8, 4));
  });

  it('Elephant moves 2 diagonally, respects river boundary, and is blocked by elephant eye', () => {
    const board = createBoardFromPieces([
      p('RED', 'GENERAL', 9, 4),
      p('BLACK', 'GENERAL', 0, 3),
      p('RED', 'ELEPHANT', 5, 4), // standing on Red river bank
      p('RED', 'SOLDIER', 6, 3),  // blocks bottom-left elephant eye toward (7,2)
    ]);
    const moves = getLegalMovesForSquare(board, { row: 5, col: 4 });
    // Cannot cross river to (3,2) or (3,6); (7,2) blocked by eye at (6,3); ONLY (7,6) is legal
    assert.equal(moves.length, 1);
    assert.ok(hasMove(moves, 7, 6));
  });

  it('Horse moves in L-shapes and is blocked by horse leg on any orthogonal side', () => {
    const openBoard = createBoardFromPieces([
      p('RED', 'GENERAL', 9, 4),
      p('BLACK', 'GENERAL', 0, 3),
      p('RED', 'HORSE', 5, 4),
    ]);
    assert.equal(getLegalMovesForSquare(openBoard, { row: 5, col: 4 }).length, 8);

    const blockedBoard = createBoardFromPieces([
      p('RED', 'GENERAL', 9, 4),
      p('BLACK', 'GENERAL', 0, 3),
      p('RED', 'HORSE', 5, 4),
      p('BLACK', 'SOLDIER', 4, 4), // blocks upward legs (3,3) & (3,5)
      p('RED', 'SOLDIER', 5, 5),   // blocks rightward legs (4,6) & (6,6)
    ]);
    const moves = getLegalMovesForSquare(blockedBoard, { row: 5, col: 4 });
    assert.equal(moves.length, 4);
    assert.ok(!hasMove(moves, 3, 3));
    assert.ok(!hasMove(moves, 3, 5));
    assert.ok(!hasMove(moves, 4, 6));
    assert.ok(!hasMove(moves, 6, 6));
    assert.ok(hasMove(moves, 7, 3));
    assert.ok(hasMove(moves, 7, 5));
    assert.ok(hasMove(moves, 4, 2));
    assert.ok(hasMove(moves, 6, 2));
  });

  it('Chariot slides orthogonally, stops before friendlies, and captures first enemy', () => {
    const board = createBoardFromPieces([
      p('RED', 'GENERAL', 9, 4),
      p('BLACK', 'GENERAL', 0, 3),
      p('RED', 'CHARIOT', 5, 4),
      p('RED', 'SOLDIER', 5, 6),   // friendly blocker to right -> stops at (5,5)
      p('BLACK', 'SOLDIER', 5, 2), // enemy to left -> can capture (5,2), stops before (5,1)
    ]);
    const moves = getLegalMovesForSquare(board, { row: 5, col: 4 });
    assert.ok(hasMove(moves, 5, 5));
    assert.ok(!hasMove(moves, 5, 6));
    assert.ok(!hasMove(moves, 5, 7));
    assert.ok(hasMove(moves, 5, 3));
    assert.ok(hasMove(moves, 5, 2));
    assert.ok(!hasMove(moves, 5, 1));
  });

  it('Cannon moves on empty squares without capturing and captures ONLY over exactly one screen', () => {
    const board = createBoardFromPieces([
      p('RED', 'GENERAL', 9, 4),
      p('BLACK', 'GENERAL', 0, 3),
      p('RED', 'CANNON', 5, 1),
      p('BLACK', 'SOLDIER', 5, 3), // screen (cannot be captured directly!)
      p('BLACK', 'HORSE', 5, 6),   // capturable over 1 screen
      p('BLACK', 'CHARIOT', 5, 8), // behind 2 screens -> NOT capturable
    ]);
    const moves = getLegalMovesForSquare(board, { row: 5, col: 1 });
    assert.ok(hasMove(moves, 5, 2));   // empty before screen
    assert.ok(!hasMove(moves, 5, 3));  // cannot capture screen itself
    assert.ok(!hasMove(moves, 5, 4));  // cannot land on empty square after screen
    assert.ok(!hasMove(moves, 5, 5));
    assert.ok(hasMove(moves, 5, 6));   // captures enemy over exact 1 screen
    assert.ok(!hasMove(moves, 5, 8));  // cannot jump 2 pieces
  });

  it('Soldier moves only forward before crossing river, and forward + sideways (never backward) after river', () => {
    const board = createBoardFromPieces([
      p('RED', 'GENERAL', 9, 4),
      p('BLACK', 'GENERAL', 0, 3),
      p('RED', 'SOLDIER', 6, 4),   // Red home side (row 6 >= 5)
      p('RED', 'SOLDIER', 4, 4),   // Red crossed river (row 4 <= 4)
      p('BLACK', 'SOLDIER', 3, 2), // Black home side (row 3 <= 4)
      p('BLACK', 'SOLDIER', 5, 2), // Black crossed river (row 5 >= 5)
    ]);

    const redHome = getLegalMovesForSquare(board, { row: 6, col: 4 });
    assert.deepEqual(redHome, [{ row: 5, col: 4 }]);

    const redCrossed = getLegalMovesForSquare(board, { row: 4, col: 4 });
    assert.equal(redCrossed.length, 3);
    assert.ok(hasMove(redCrossed, 3, 4));
    assert.ok(hasMove(redCrossed, 4, 3));
    assert.ok(hasMove(redCrossed, 4, 5));
    assert.ok(!hasMove(redCrossed, 5, 4)); // never backward

    const blackHome = getLegalMovesForSquare(board, { row: 3, col: 2 });
    assert.deepEqual(blackHome, [{ row: 4, col: 2 }]);

    const blackCrossed = getLegalMovesForSquare(board, { row: 5, col: 2 });
    assert.equal(blackCrossed.length, 3);
    assert.ok(hasMove(blackCrossed, 6, 2));
    assert.ok(hasMove(blackCrossed, 5, 1));
    assert.ok(hasMove(blackCrossed, 5, 3));
    assert.ok(!hasMove(blackCrossed, 4, 2)); // never backward
  });
});

describe('Xiangqi Engine — Flying General, Self-Check, Check, Checkmate & Stalemate', () => {
  it('enforces the Flying General rule (prevents facing generals and pins last blocker)', () => {
    const board = createBoardFromPieces([
      p('RED', 'GENERAL', 9, 4),
      p('BLACK', 'GENERAL', 0, 4),
      p('RED', 'CHARIOT', 5, 4), // sole blocker between both generals
    ]);
    assert.equal(areGeneralsFacing(board), false);

    // Chariot may move along col 4, but CANNOT leave col 4 because generals would face
    const chariotMoves = getLegalMovesForSquare(board, { row: 5, col: 4 });
    assert.ok(chariotMoves.every((m) => m.col === 4));
    assert.ok(!hasMove(chariotMoves, 5, 3));

    // General on adjacent file cannot step into facing file when clear
    const openFacing = createBoardFromPieces([
      p('RED', 'GENERAL', 9, 3),
      p('BLACK', 'GENERAL', 0, 4),
    ]);
    const genMoves = getLegalMovesForSquare(openFacing, { row: 9, col: 3 });
    assert.ok(!hasMove(genMoves, 9, 4));
    assert.ok(hasMove(genMoves, 8, 3));
  });

  it('prevents moving a pinned piece that would leave own General in check', () => {
    const board = createBoardFromPieces([
      p('RED', 'GENERAL', 9, 4),
      p('BLACK', 'GENERAL', 0, 3),
      p('RED', 'HORSE', 7, 4),    // pinned to Red General by Black Chariot
      p('BLACK', 'CHARIOT', 2, 4),
    ]);
    assert.equal(getLegalMovesForSquare(board, { row: 7, col: 4 }).length, 0);
  });

  it('detects CHECK and restricts moves to those that resolve check', () => {
    const board = createBoardFromPieces([
      p('RED', 'GENERAL', 9, 4),
      p('BLACK', 'GENERAL', 0, 3),
      p('BLACK', 'CHARIOT', 5, 4), // checks Red General
      p('RED', 'CHARIOT', 7, 0),   // can block at (7,4), cannot wander elsewhere
    ]);
    assert.equal(isInCheck(board, 'RED'), true);
    const chariotMoves = getLegalMovesForSquare(board, { row: 7, col: 0 });
    assert.deepEqual(chariotMoves, [{ row: 7, col: 4 }]);
  });

  it('detects CHECKMATE and prevents any subsequent moves', () => {
    // Classic Red Chariot + Flying General support checkmate on Black General at (0,4)
    // Black General at (0,4) blocked by own Advisor at (1,4) & (0,5)? Even cleaner: double chariot mate!
    const board = createBoardFromPieces([
      p('RED', 'GENERAL', 9, 5),
      p('BLACK', 'GENERAL', 0, 4),
      p('RED', 'CHARIOT', 1, 0), // controls entire row 1
      p('RED', 'CHARIOT', 2, 1), // about to deliver mate on (0,1)
    ]);
    const s0 = createGameStateFromBoard(board, 'RED');
    const res = applyMove(s0, { row: 2, col: 1 }, { row: 0, col: 1 });
    assert.equal(res.ok, true);
    if (!res.ok) return;

    assert.equal(isCheckmate(res.state.board, 'BLACK'), true);
    assert.equal(res.state.status, 'CHECKMATE');
    assert.equal(res.state.winner, 'RED');

    // Further moves after game over are rejected
    const afterOver = applyMove(res.state, { row: 0, col: 4 }, { row: 0, col: 3 });
    assert.equal(afterOver.ok, false);
    if (!afterOver.ok) assert.equal(afterOver.reason, 'GAME_OVER');
  });

  it('detects STALEMATE (no legal moves while not in check) as a loss in Xiangqi', () => {
    // Black General trapped at (0,3): not in check,
    // (0,4) controlled by Red General on file 4 (Flying General!),
    // (1,3) controlled by Red Chariot on row 1.
    const board = createBoardFromPieces([
      p('BLACK', 'GENERAL', 0, 3),
      p('RED', 'GENERAL', 9, 4),
      p('RED', 'CHARIOT', 1, 8),
    ]);
    assert.equal(isInCheck(board, 'BLACK'), false);
    assert.equal(isStalemate(board, 'BLACK'), true);
    const state = createGameStateFromBoard(board, 'BLACK');
    assert.equal(state.status, 'STALEMATE');
    assert.equal(state.winner, 'RED');
  });

  it('tracks captured pieces, resign, and agreed draw cleanly', () => {
    const board = createBoardFromPieces([
      p('RED', 'GENERAL', 9, 4),
      p('BLACK', 'GENERAL', 0, 3),
      p('RED', 'CHARIOT', 5, 2),
      p('BLACK', 'HORSE', 5, 6),
    ]);
    const s0 = createGameStateFromBoard(board, 'RED');
    const cap = applyMove(s0, { row: 5, col: 2 }, { row: 5, col: 6 });
    assert.equal(cap.ok, true);
    if (!cap.ok) return;
    assert.equal(cap.state.capturedPieces.BLACK.length, 1);
    assert.equal(cap.state.capturedPieces.BLACK[0]?.role, 'HORSE');

    const resigned = resignGame(cap.state, 'BLACK');
    assert.equal(resigned.status, 'RESIGNED');
    assert.equal(resigned.winner, 'RED');

    const drawn = agreeDraw(cap.state);
    assert.equal(drawn.status, 'DRAW');
    assert.equal(drawn.winner, null);
  });
});

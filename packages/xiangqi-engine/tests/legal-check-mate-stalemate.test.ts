import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  applyMove,
  areGeneralsFacing,
  createBoardFromPieces,
  createGameStateFromBoard,
  createGameStateFromFen,
  createInitialGameState,
  createPiece,
  getAllLegalMoves,
  getAttackingPieces,
  getCheckingPieces,
  getGameStatus,
  getLegalMovesForSquare,
  getPieceAt,
  getPseudoLegalMoves,
  hasAnyLegalMove,
  isCheckmate,
  isInCheck,
  isSquareAttacked,
  isStalemate,
  serializeBoardPlacement,
  validateMove,
  type Coord,
  type PieceColor,
  type PieceRole,
  type PlacedPiece,
} from '../src/index.ts';

let seq = 100;
function make(
  color: PieceColor,
  role: PieceRole,
  row: number,
  col: number,
  id?: string
): PlacedPiece {
  const piece = createPiece(color, role, seq++);
  return { ...piece, id: id ?? piece.id, row, col };
}

function hasMove(moves: readonly Coord[], row: number, col: number): boolean {
  return moves.some((m) => m.row === row && m.col === col);
}

describe('M2.3 — A. Legal Move Validation & General Safety', () => {
  it('enforces correct turn, rejects wrong turn, out-of-bounds, empty origin, invalid destination, and friendly capture', () => {
    const s0 = createInitialGameState();

    // Wrong turn (Black tries to move on Red's turn)
    const wrongTurn = validateMove(s0, { row: 3, col: 0 }, { row: 4, col: 0 });
    assert.equal(wrongTurn.ok, false);
    if (!wrongTurn.ok) {
      assert.equal(wrongTurn.reason, 'WRONG_TURN');
      assert.equal(wrongTurn.code, 'GAME_001');
    }

    // Out-of-bounds coordinate
    const oob = validateMove(s0, { row: 9, col: 0 }, { row: 10, col: 0 });
    assert.equal(oob.ok, false);
    if (!oob.ok) {
      assert.equal(oob.reason, 'OUT_OF_BOUNDS');
      assert.equal(oob.code, 'GAME_002');
    }

    // Empty square origin
    const noPiece = validateMove(s0, { row: 5, col: 4 }, { row: 4, col: 4 });
    assert.equal(noPiece.ok, false);
    if (!noPiece.ok) assert.equal(noPiece.reason, 'NO_PIECE');

    // Invalid destination for Soldier (backward)
    const badDest = validateMove(s0, { row: 6, col: 4 }, { row: 7, col: 4 });
    assert.equal(badDest.ok, false);
    if (!badDest.ok) assert.equal(badDest.reason, 'ILLEGAL_MOVE');

    // Friendly-piece capture (Red Chariot at (9,0) tries to capture Red Horse at (9,1))
    const friendly = validateMove(s0, { row: 9, col: 0 }, { row: 9, col: 1 });
    assert.equal(friendly.ok, false);
    if (!friendly.ok) assert.equal(friendly.reason, 'ILLEGAL_MOVE');

    // Valid Red move succeeds
    const valid = validateMove(s0, { row: 7, col: 7 }, { row: 7, col: 4 });
    assert.equal(valid.ok, true);
  });

  it('prevents capturing the opponent General as an ordinary legal move while keeping pseudo-legal separate', () => {
    const board = createBoardFromPieces([
      make('BLACK', 'GENERAL', 0, 4),
      make('RED', 'CHARIOT', 5, 4),
      make('RED', 'GENERAL', 9, 3),
    ]);
    const state = createGameStateFromBoard(board, 'RED');

    // Pseudo-legal Chariot sees (0,4), but legal move validation forbids capturing opposing General
    const pseudo = getPseudoLegalMoves(board, { row: 5, col: 4 });
    assert.ok(hasMove(pseudo, 0, 4));

    const legal = getLegalMovesForSquare(board, { row: 5, col: 4 });
    assert.ok(!hasMove(legal, 0, 4));
    assert.ok(hasMove(legal, 1, 4));

    const attempt = applyMove(state, { row: 5, col: 4 }, { row: 0, col: 4 });
    assert.equal(attempt.ok, false);
    if (!attempt.ok) assert.equal(attempt.reason, 'ILLEGAL_MOVE');
  });

  it('prevents self-check, rejects moves that leave existing check unresolved, and allows escaping, blocking, or capturing the checker', () => {
    // Red General at (9,4) checked by Black Chariot at (5,4); Red Chariot at (7,0) can block at (7,4);
    // Red Cannon at (5,7) can capture checking Chariot over screen (5,6); Red Soldier at (6,0) cannot resolve check.
    const board = createBoardFromPieces([
      make('RED', 'GENERAL', 9, 4),
      make('BLACK', 'GENERAL', 0, 3),
      make('BLACK', 'CHARIOT', 5, 4),
      make('RED', 'CHARIOT', 7, 0),
      make('RED', 'CANNON', 5, 7),
      make('RED', 'SOLDIER', 5, 6),
      make('RED', 'SOLDIER', 6, 0),
    ]);
    const state = createGameStateFromBoard(board, 'RED');
    assert.equal(state.status, 'CHECK');

    // Moving unrelated Soldier fails to resolve check -> rejected with LEAVES_GENERAL_IN_CHECK
    const failResolve = applyMove(state, { row: 6, col: 0 }, { row: 5, col: 0 });
    assert.equal(failResolve.ok, false);
    if (!failResolve.ok) assert.equal(failResolve.reason, 'LEAVES_GENERAL_IN_CHECK');

    // 1. Moving General out of check: (9,4) -> (9,5) allowed (note (9,3) blocked by Facing Generals!)
    const escapeGen = applyMove(state, { row: 9, col: 4 }, { row: 9, col: 5 });
    assert.equal(escapeGen.ok, true);
    if (escapeGen.ok) assert.equal(isInCheck(escapeGen.state.board, 'RED'), false);

    // 2. Blocking checking line: Red Chariot (7,0) -> (7,4) allowed
    const blockCheck = applyMove(state, { row: 7, col: 0 }, { row: 7, col: 4 });
    assert.equal(blockCheck.ok, true);
    if (blockCheck.ok) assert.equal(isInCheck(blockCheck.state.board, 'RED'), false);

    // 3. Capturing checking piece: Red Cannon (5,7) -> (5,4) allowed
    const captureChecker = applyMove(state, { row: 5, col: 7 }, { row: 5, col: 4 });
    assert.equal(captureChecker.ok, true);
    if (captureChecker.ok) assert.equal(isInCheck(captureChecker.state.board, 'RED'), false);
  });

  it('prevents pinned pieces from moving off the pin line and prevents creating a self-check Cannon screen', () => {
    // 1. Horse pinned by enemy Chariot
    const pinBoard = createBoardFromPieces([
      make('RED', 'GENERAL', 9, 4),
      make('BLACK', 'GENERAL', 0, 3),
      make('RED', 'HORSE', 7, 4),
      make('BLACK', 'CHARIOT', 2, 4),
    ]);
    assert.equal(getLegalMovesForSquare(pinBoard, { row: 7, col: 4 }).length, 0);

    // 2. Moving a friendly piece onto a file between enemy Cannon and own General creates a self-check screen!
    const screenBoard = createBoardFromPieces([
      make('RED', 'GENERAL', 9, 4),
      make('BLACK', 'GENERAL', 0, 3),
      make('BLACK', 'CANNON', 3, 4), // 0 screens currently -> NOT checking Red
      make('RED', 'CHARIOT', 6, 1),  // moving to (6,4) would create the 1st screen -> self-check!
    ]);
    assert.equal(isInCheck(screenBoard, 'RED'), false);
    const chariotMoves = getLegalMovesForSquare(screenBoard, { row: 6, col: 1 });
    assert.ok(!hasMove(chariotMoves, 6, 4));
    assert.ok(hasMove(chariotMoves, 6, 3));
  });
});

describe('M2.3 — B. Independent Directional Check & Attack Detection (All 7 Pieces)', () => {
  it('detects Chariot orthogonal attacks without intervening pieces and stops at blockers', () => {
    const board = createBoardFromPieces([
      make('RED', 'GENERAL', 9, 4),
      make('BLACK', 'GENERAL', 0, 3),
      make('BLACK', 'CHARIOT', 4, 4),
    ]);
    assert.equal(isInCheck(board, 'RED'), true);
    assert.equal(isSquareAttacked(board, { row: 9, col: 4 }, 'BLACK'), true);
    assert.equal(getCheckingPieces(board, 'RED').length, 1);
    assert.equal(getCheckingPieces(board, 'RED')[0]?.role, 'CHARIOT');

    const blocked = createBoardFromPieces([
      make('RED', 'GENERAL', 9, 4),
      make('BLACK', 'GENERAL', 0, 3),
      make('BLACK', 'CHARIOT', 4, 4),
      make('RED', 'SOLDIER', 6, 4),
    ]);
    assert.equal(isInCheck(blocked, 'RED'), false);
  });

  it('detects Cannon check with exact 1 screen, and NOT with 0 screens or 2+ screens', () => {
    // 0 screens -> NO check
    const zeroScreens = createBoardFromPieces([
      make('RED', 'GENERAL', 9, 4),
      make('BLACK', 'GENERAL', 0, 3),
      make('BLACK', 'CANNON', 3, 4),
    ]);
    assert.equal(isInCheck(zeroScreens, 'RED'), false);

    // Exact 1 screen -> CHECK
    const oneScreen = createBoardFromPieces([
      make('RED', 'GENERAL', 9, 4),
      make('BLACK', 'GENERAL', 0, 3),
      make('BLACK', 'CANNON', 3, 4),
      make('RED', 'SOLDIER', 6, 4),
    ]);
    assert.equal(isInCheck(oneScreen, 'RED'), true);
    assert.equal(getCheckingPieces(oneScreen, 'RED')[0]?.role, 'CANNON');

    // 2 screens -> NO check
    const twoScreens = createBoardFromPieces([
      make('RED', 'GENERAL', 9, 4),
      make('BLACK', 'GENERAL', 0, 3),
      make('BLACK', 'CANNON', 3, 4),
      make('RED', 'SOLDIER', 6, 4),
      make('BLACK', 'SOLDIER', 5, 4),
    ]);
    assert.equal(isInCheck(twoScreens, 'RED'), false);
  });

  it('detects Horse check with unblocked leg and ignores Horse with blocked leg (all orientations)', () => {
    // Black Horse at (7,3) attacks Red General at (9,4); leg is at (8,3)
    const unblocked = createBoardFromPieces([
      make('RED', 'GENERAL', 9, 4),
      make('BLACK', 'GENERAL', 0, 3),
      make('BLACK', 'HORSE', 7, 3),
    ]);
    assert.equal(isInCheck(unblocked, 'RED'), true);
    assert.equal(getCheckingPieces(unblocked, 'RED')[0]?.role, 'HORSE');

    const blockedLeg = createBoardFromPieces([
      make('RED', 'GENERAL', 9, 4),
      make('BLACK', 'GENERAL', 0, 3),
      make('BLACK', 'HORSE', 7, 3),
      make('RED', 'ADVISOR', 8, 3), // blocks horse leg at (8,3)
    ]);
    assert.equal(isInCheck(blockedLeg, 'RED'), false);

    // Horizontal L-shape: Black Horse at (8,6) attacks (9,4); leg is at (8,5)
    const horizUnblocked = createBoardFromPieces([
      make('RED', 'GENERAL', 9, 4),
      make('BLACK', 'GENERAL', 0, 3),
      make('BLACK', 'HORSE', 8, 6),
    ]);
    assert.equal(isInCheck(horizUnblocked, 'RED'), true);

    const horizBlocked = createBoardFromPieces([
      make('RED', 'GENERAL', 9, 4),
      make('BLACK', 'GENERAL', 0, 3),
      make('BLACK', 'HORSE', 8, 6),
      make('BLACK', 'SOLDIER', 8, 5), // blocks horizontal horse leg at (8,5)
    ]);
    assert.equal(isInCheck(horizBlocked, 'RED'), false);
  });

  it('detects Soldier attacks for both Red and Black (forward always; horizontal ONLY after crossing river; never backward)', () => {
    // Black Soldier forward check on Red General: (8,4) -> (9,4)
    const blackFwd = createBoardFromPieces([
      make('RED', 'GENERAL', 9, 4),
      make('BLACK', 'GENERAL', 0, 3),
      make('BLACK', 'SOLDIER', 8, 4),
    ]);
    assert.equal(isInCheck(blackFwd, 'RED'), true);

    // Black Soldier sideways check after crossing river: (9,5) -> (9,4)
    const blackSide = createBoardFromPieces([
      make('RED', 'GENERAL', 9, 4),
      make('BLACK', 'GENERAL', 0, 3),
      make('BLACK', 'SOLDIER', 9, 5),
    ]);
    assert.equal(isInCheck(blackSide, 'RED'), true);

    // Black Soldier BEFORE river (row 4) does NOT attack horizontally (4,5) -> (4,4)
    const blackBeforeRiver = createBoardFromPieces([
      make('RED', 'GENERAL', 9, 4),
      make('BLACK', 'GENERAL', 0, 3),
      make('BLACK', 'SOLDIER', 4, 5),
    ]);
    assert.equal(isSquareAttacked(blackBeforeRiver, { row: 4, col: 4 }, 'BLACK'), false);
    assert.equal(isSquareAttacked(blackBeforeRiver, { row: 5, col: 5 }, 'BLACK'), true);

    // Red Soldier forward check on Black General: (1,4) -> (0,4)
    const redFwd = createBoardFromPieces([
      make('RED', 'GENERAL', 9, 3),
      make('BLACK', 'GENERAL', 0, 4),
      make('RED', 'SOLDIER', 1, 4),
    ]);
    assert.equal(isInCheck(redFwd, 'BLACK'), true);

    // Red Soldier sideways check after crossing river: (0,3) -> (0,4)
    const redSide = createBoardFromPieces([
      make('RED', 'GENERAL', 9, 3),
      make('BLACK', 'GENERAL', 0, 4),
      make('RED', 'SOLDIER', 0, 3),
    ]);
    assert.equal(isInCheck(redSide, 'BLACK'), true);

    // Red Soldier BEFORE river (row 5) does NOT attack horizontally (5,3) -> (5,4), and NEVER attacks backward (6,3)
    const redBeforeRiver = createBoardFromPieces([
      make('RED', 'GENERAL', 9, 4),
      make('BLACK', 'GENERAL', 0, 3),
      make('RED', 'SOLDIER', 5, 3),
    ]);
    assert.equal(isSquareAttacked(redBeforeRiver, { row: 5, col: 4 }, 'RED'), false);
    assert.equal(isSquareAttacked(redBeforeRiver, { row: 6, col: 3 }, 'RED'), false);
    assert.equal(isSquareAttacked(redBeforeRiver, { row: 4, col: 3 }, 'RED'), true);
  });

  it('detects Advisor, Elephant (with eye-block and river restriction), and General palace attacks accurately', () => {
    // Advisor at (8,4) attacks Red palace corners (7,3), (7,5), (9,3), (9,5), NOT outside palace (6,2)
    const advBoard = createBoardFromPieces([
      make('RED', 'GENERAL', 9, 4),
      make('BLACK', 'GENERAL', 0, 3),
      make('RED', 'ADVISOR', 8, 4),
    ]);
    assert.equal(isSquareAttacked(advBoard, { row: 7, col: 3 }, 'RED'), true);
    assert.equal(isSquareAttacked(advBoard, { row: 7, col: 5 }, 'RED'), true);
    assert.equal(isSquareAttacked(advBoard, { row: 8, col: 3 }, 'RED'), false); // non-diagonal

    // General at (8,4) attacks orthogonally inside palace (7,4), NOT diagonally (7,3) and NOT outside palace
    const genBoard = createBoardFromPieces([
      make('RED', 'GENERAL', 7, 4),
      make('BLACK', 'GENERAL', 0, 3),
    ]);
    assert.equal(isSquareAttacked(genBoard, { row: 8, col: 4 }, 'RED'), true);
    assert.equal(isSquareAttacked(genBoard, { row: 6, col: 4 }, 'RED'), false); // outside Red palace

    // Elephant at (5,4) (Red river bank) attacks (7,2) & (7,6) unless eye blocked; NEVER crosses river to (3,2)
    const eleBoard = createBoardFromPieces([
      make('RED', 'GENERAL', 9, 4),
      make('BLACK', 'GENERAL', 0, 3),
      make('RED', 'ELEPHANT', 5, 4),
      make('BLACK', 'SOLDIER', 6, 3), // blocks eye toward (7,2)
    ]);
    assert.equal(isSquareAttacked(eleBoard, { row: 7, col: 6 }, 'RED'), true);
    assert.equal(isSquareAttacked(eleBoard, { row: 7, col: 2 }, 'RED'), false); // eye blocked
    assert.equal(isSquareAttacked(eleBoard, { row: 3, col: 2 }, 'RED'), false); // across river
    assert.equal(getAttackingPieces(eleBoard, { row: 7, col: 6 }, 'RED')[0]?.role, 'ELEPHANT');
  });
});

describe('M2.3 — C. General Facing Rule (Lộ Mặt Tướng)', () => {
  it('detects directly facing Generals, allows 1 blocking piece, rejects exposing file, and allows blocking file', () => {
    // 1. Directly facing Generals
    const facing = createBoardFromPieces([
      make('BLACK', 'GENERAL', 0, 4),
      make('RED', 'GENERAL', 9, 4),
    ]);
    assert.equal(areGeneralsFacing(facing), true);
    assert.equal(isInCheck(facing, 'RED'), true);
    assert.equal(isInCheck(facing, 'BLACK'), true);
    assert.equal(getCheckingPieces(facing, 'RED')[0]?.role, 'GENERAL');

    // 2. One blocking piece -> not facing, and exposing the open file is rejected with FACING_GENERALS
    const oneBlocker = createBoardFromPieces([
      make('BLACK', 'GENERAL', 0, 4),
      make('RED', 'GENERAL', 9, 4),
      make('RED', 'CHARIOT', 5, 4),
    ]);
    assert.equal(areGeneralsFacing(oneBlocker), false);
    const s1 = createGameStateFromBoard(oneBlocker, 'RED');
    const expose = applyMove(s1, { row: 5, col: 4 }, { row: 5, col: 3 });
    assert.equal(expose.ok, false);
    if (!expose.ok) assert.equal(expose.reason, 'FACING_GENERALS');

    // Moving blocker along col 4 stays blocked -> allowed!
    const stayOnFile = applyMove(s1, { row: 5, col: 4 }, { row: 3, col: 4 });
    assert.equal(stayOnFile.ok, true);

    // 3. Moving a piece to block an open file between Generals is allowed
    const openAside = createBoardFromPieces([
      make('BLACK', 'GENERAL', 0, 4),
      make('RED', 'GENERAL', 9, 3),
      make('RED', 'CHARIOT', 5, 1),
    ]);
    const s2 = createGameStateFromBoard(openAside, 'RED');
    // Before blocking, Red General cannot step onto col 4
    const badStep = validateMove(s2, { row: 9, col: 3 }, { row: 9, col: 4 });
    assert.equal(badStep.ok, false);
    if (!badStep.ok) assert.equal(badStep.reason, 'FACING_GENERALS');

    // Blocking col 4 with Red Chariot is legal
    const blockMove = applyMove(s2, { row: 5, col: 1 }, { row: 5, col: 4 });
    assert.equal(blockMove.ok, true);
  });
});

describe('M2.3 — D. Checkmate Detection & Escape Possibilities', () => {
  it('detects Checkmate by Chariot (double chariot back-rank mate)', () => {
    const board = createBoardFromPieces([
      make('BLACK', 'GENERAL', 0, 4),
      make('RED', 'CHARIOT', 1, 0),
      make('RED', 'CHARIOT', 2, 1),
      make('RED', 'GENERAL', 9, 3),
    ]);
    const s0 = createGameStateFromBoard(board, 'RED');
    const res = applyMove(s0, { row: 2, col: 1 }, { row: 0, col: 1 });
    assert.equal(res.ok, true);
    if (!res.ok) return;

    assert.equal(isCheckmate(res.state.board, 'BLACK'), true);
    assert.equal(res.state.status, 'CHECKMATE');
    assert.equal(res.state.resultReason, 'CHECKMATE');
    assert.equal(res.state.winner, 'RED');
  });

  it('detects Checkmate by Cannon (Heavy Cannon / Trùng Pháo mate)', () => {
    // Classic Heavy Cannon on file 4: Red Cannons at (3,4) & (4,4), Red General on col 3,
    // Black General at (0,4) boxed in by own Advisors at (0,3), (0,5) and Soldier/Chariot blocking (1,4)?
    // Even cleaner: Red Cannon at (3,4) & (5,4) with Red General at (9,5) controlling col 5,
    // Black General at (0,4) boxed on left by Black Advisor at (0,3) & (1,3), Red Chariot on row 1?
    // Pure Cannon mate: Black General at (0,4), Black Advisor at (1,4) acts as screen for Red Cannon at (4,4)
    // AND blocks (1,4); Black Advisors/pieces block (0,3) & (0,5), OR Red General at (9,3) + Red Chariot at (2,5):
    const board = createBoardFromPieces([
      make('BLACK', 'GENERAL', 0, 4),
      make('BLACK', 'ADVISOR', 0, 3),
      make('BLACK', 'ADVISOR', 0, 5),
      make('RED', 'CANNON', 2, 4), // screen + controls row 2
      make('RED', 'CANNON', 5, 4), // delivers check over (2,4)
      make('RED', 'CHARIOT', 1, 8), // controls row 1 so General cannot step to (1,4)
      make('RED', 'GENERAL', 9, 3),
    ]);
    // Verify Black General at (0,4) is checked by Cannon at (5,4) over screen (2,4) and has 0 legal moves
    assert.equal(isInCheck(board, 'BLACK'), true);
    assert.equal(getCheckingPieces(board, 'BLACK').some((p) => p.role === 'CANNON'), true);
    assert.equal(isCheckmate(board, 'BLACK'), true);
    assert.equal(getGameStatus(board, 'BLACK').status, 'CHECKMATE');
  });

  it('detects Checkmate by Horse (Smothered Corner / Ngọa Tào Mã style)', () => {
    // Black General at (0,4) hemmed in by own Advisors at (0,3), (1,4) and Black Soldier at (0,5) -> wait (0,5) Advisor:
    // Black General at (0,4), Black Advisor at (0,3), Black Advisor at (0,5), Red Chariot controls row 1 (1,0),
    // Red Horse at (2,3) checks (0,4) via unblocked leg (1,3)! No Black piece can capture Horse or block leg (1,3)!
    const board = createBoardFromPieces([
      make('BLACK', 'GENERAL', 0, 4),
      make('BLACK', 'ADVISOR', 0, 3),
      make('BLACK', 'ADVISOR', 0, 5),
      make('RED', 'HORSE', 2, 3),   // checks (0,4) with leg at (1,3)
      make('RED', 'CHARIOT', 1, 0), // controls row 1 so (1,4) is lethal
      make('RED', 'GENERAL', 9, 3),
    ]);
    assert.equal(getCheckingPieces(board, 'BLACK').length, 1);
    assert.equal(getCheckingPieces(board, 'BLACK')[0]?.role, 'HORSE');
    assert.equal(isCheckmate(board, 'BLACK'), true);
    assert.equal(getGameStatus(board, 'BLACK').status, 'CHECKMATE');
  });

  it('detects Checkmate with multiple simultaneous checking pieces (Double Check)', () => {
    // Black General at (0,4) checked by BOTH Red Chariot (0,1) AND Red Horse (2,5) (leg at 1,5),
    // with (1,4) controlled by Red Chariot at (1,8) -> neither checker can be resolved simultaneously!
    const board = createBoardFromPieces([
      make('BLACK', 'GENERAL', 0, 4),
      make('RED', 'CHARIOT', 0, 1),
      make('RED', 'HORSE', 2, 5),
      make('RED', 'CHARIOT', 1, 8),
      make('BLACK', 'CHARIOT', 5, 1), // could capture (0,1) alone, but STILL in check from Horse!
      make('RED', 'GENERAL', 9, 3),
    ]);
    assert.equal(getCheckingPieces(board, 'BLACK').length, 2);
    assert.equal(isCheckmate(board, 'BLACK'), true);
    assert.equal(getGameStatus(board, 'BLACK').status, 'CHECKMATE');
  });

  it('recognizes legal escapes in dangerous-looking positions (including removing/adding a Cannon screen)', () => {
    // Black General at (0,4) checked by Red Cannon at (5,4) over Black Chariot screen at (2,4);
    // Moving the screen (Black Chariot (2,4) -> (2,5)) removes the Cannon screen and escapes check!
    const removeScreenBoard = createBoardFromPieces([
      make('BLACK', 'GENERAL', 0, 4),
      make('BLACK', 'ADVISOR', 0, 3),
      make('BLACK', 'ADVISOR', 0, 5),
      make('BLACK', 'CHARIOT', 2, 4), // screen that can step off file 4!
      make('RED', 'CANNON', 5, 4),
      make('RED', 'CHARIOT', 1, 8),
      make('RED', 'GENERAL', 9, 3),
    ]);
    assert.equal(isInCheck(removeScreenBoard, 'BLACK'), true);
    assert.equal(isCheckmate(removeScreenBoard, 'BLACK'), false);
    assert.equal(getGameStatus(removeScreenBoard, 'BLACK').status, 'CHECK');
    assert.ok(hasMove(getLegalMovesForSquare(removeScreenBoard, { row: 2, col: 4 }), 2, 5));

    // Adding a 2nd piece between Cannon and General ALSO resolves Cannon check!
    const addSecondScreenBoard = createBoardFromPieces([
      make('BLACK', 'GENERAL', 0, 4),
      make('BLACK', 'ADVISOR', 0, 3),
      make('BLACK', 'ADVISOR', 0, 5),
      make('RED', 'SOLDIER', 3, 4),   // existing 1st screen
      make('RED', 'CANNON', 5, 4),    // checking over (3,4)
      make('RED', 'CHARIOT', 1, 8),   // prevents General stepping to (1,4)
      make('BLACK', 'CHARIOT', 2, 0), // can move to (2,4) creating a 2nd screen!
      make('RED', 'GENERAL', 9, 3),
    ]);
    assert.equal(isInCheck(addSecondScreenBoard, 'BLACK'), true);
    assert.equal(isCheckmate(addSecondScreenBoard, 'BLACK'), false);
    assert.ok(hasMove(getLegalMovesForSquare(addSecondScreenBoard, { row: 2, col: 0 }), 2, 4));
  });
});

describe('M2.3 — E. Xiangqi Stalemate Detection (Loss, Distinct from Checkmate)', () => {
  it('classifies no legal moves + NOT in check as STALEMATE (loss for side to move)', () => {
    // Black General trapped at (0,3): not in check; (0,4) facing Red General; (1,3) controlled by Red Chariot
    const board = createBoardFromPieces([
      make('BLACK', 'GENERAL', 0, 3),
      make('RED', 'GENERAL', 9, 4),
      make('RED', 'CHARIOT', 1, 8),
    ]);
    assert.equal(isInCheck(board, 'BLACK'), false);
    assert.equal(hasAnyLegalMove(board, 'BLACK'), false);
    assert.equal(isStalemate(board, 'BLACK'), true);
    assert.equal(isCheckmate(board, 'BLACK'), false);

    const status = getGameStatus(board, 'BLACK');
    assert.equal(status.status, 'STALEMATE');
    assert.equal(status.resultReason, 'STALEMATE');
    assert.equal(status.winner, 'RED');
  });

  it('classifies no legal moves + IN CHECK strictly as CHECKMATE (never STALEMATE)', () => {
    const board = createBoardFromPieces([
      make('BLACK', 'GENERAL', 0, 3),
      make('RED', 'GENERAL', 9, 4),
      make('RED', 'CHARIOT', 1, 8),
      make('RED', 'CHARIOT', 0, 8), // checks (0,3)
    ]);
    assert.equal(isInCheck(board, 'BLACK'), true);
    assert.equal(isCheckmate(board, 'BLACK'), true);
    assert.equal(isStalemate(board, 'BLACK'), false);

    const status = getGameStatus(board, 'BLACK');
    assert.equal(status.status, 'CHECKMATE');
    assert.equal(status.resultReason, 'CHECKMATE');
    assert.equal(status.winner, 'RED');
  });

  it('prevents stalemate when even one single legal move exists', () => {
    const board = createBoardFromPieces([
      make('BLACK', 'GENERAL', 0, 3),
      make('RED', 'GENERAL', 9, 4),
      make('RED', 'CHARIOT', 1, 8),
      make('BLACK', 'SOLDIER', 3, 0), // has 1 legal move: (3,0) -> (4,0)
    ]);
    assert.equal(isStalemate(board, 'BLACK'), false);
    assert.equal(getAllLegalMoves(board, 'BLACK').length, 1);
    assert.equal(getGameStatus(board, 'BLACK').status, 'PLAYING');
  });
});

describe('M2.3 — F. Immutability & Non-Recursive Performance', () => {
  it('never mutates the original board or GameState during move validation, simulations, or applyMove', () => {
    const initial = createInitialGameState();
    const initialPlacement = serializeBoardPlacement(initial.board);
    const initialFen = initial.fen;

    // Run legal move generation, attack queries, status checks, and invalid + valid move checks
    const allRedMoves = getAllLegalMoves(initial.board, 'RED');
    assert.equal(allRedMoves.length, 44); // Official Xiangqi opening position has exact 44 legal Red moves!
    assert.equal(getGameStatus(initial.board, 'RED').status, 'PLAYING');

    validateMove(initial, { row: 7, col: 7 }, { row: 7, col: 4 });
    validateMove(initial, { row: 3, col: 0 }, { row: 4, col: 0 });
    const next = applyMove(initial, { row: 7, col: 7 }, { row: 7, col: 4 });
    assert.equal(next.ok, true);

    // Original initial state & board must remain 100% untouched
    assert.equal(serializeBoardPlacement(initial.board), initialPlacement);
    assert.equal(initial.fen, initialFen);
    assert.equal(initial.moveHistory.length, 0);
    assert.equal(initial.currentPlayer, 'RED');
    assert.equal(getPieceAt(initial.board, 7, 7)?.role, 'CANNON');
    assert.equal(getPieceAt(initial.board, 7, 4), null);
  });

  it('completes repeated full-board legal move and status evaluations rapidly with zero recursive blowup', () => {
    const state = createGameStateFromFen(
      'rheakaehr/9/1c5c1/p1p1p1p1p/9/9/P1P1P1P1P/1C5C1/9/RHEAKAEHR w - - 0 1'
    );
    const start = Date.now();
    for (let i = 0; i < 150; i += 1) {
      const moves = getAllLegalMoves(state.board, 'RED');
      assert.equal(moves.length, 44);
      assert.equal(getGameStatus(state.board, 'RED').status, 'PLAYING');
    }
    const elapsedMs = Date.now() - start;
    assert.ok(elapsedMs < 1500, `Expected fast non-recursive evaluation (<1500ms), took ${elapsedMs}ms`);
  });
});

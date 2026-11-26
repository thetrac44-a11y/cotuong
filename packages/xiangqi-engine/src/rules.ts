import { areGeneralsFacing, getCheckingPieces, isInCheck } from './attacks.ts';
import { applyBoardMove, getPieceAt } from './board.ts';
import {
  BOARD_COLS,
  BOARD_ROWS,
  coordsEqual,
  getOpponentColor,
  isInsideBoard,
} from './constants.ts';
import { getPseudoLegalMoves } from './moves.ts';
import type { RepetitionEvaluation } from './repetition.ts';
import type {
  Board,
  Coord,
  GameErrorCode,
  GameResultReason,
  GameState,
  GameStatus,
  Move,
  MoveRejectionReason,
  Piece,
  PieceColor,
  PlacedPiece,
  RepetitionWarning,
  RuleSetConfig,
} from './types.ts';

export { areGeneralsFacing, getCheckingPieces, isInCheck } from './attacks.ts';

export interface BoardStatusEvaluation {
  readonly status: 'PLAYING' | 'CHECK' | 'CHECKMATE' | 'STALEMATE';
  readonly winner: PieceColor | null;
  readonly resultReason: 'CHECKMATE' | 'STALEMATE' | null;
  readonly inCheckColor: PieceColor | null;
  readonly checkingPieces: readonly PlacedPiece[];
}

export interface FullGameOutcome {
  readonly status: GameStatus;
  readonly winner: PieceColor | null;
  readonly resultReason: GameResultReason | null;
  readonly inCheckColor: PieceColor | null;
  readonly repetitionWarning: RepetitionWarning | null;
}

export type MoveValidationResult =
  | {
      readonly ok: true;
      readonly piece: Piece;
      readonly capturedPiece: Piece | null;
      readonly nextBoard: Board;
    }
  | {
      readonly ok: false;
      readonly reason: MoveRejectionReason;
      readonly code: GameErrorCode;
    };

function isTerminalStatus(status: GameStatus): boolean {
  return (
    status === 'CHECKMATE' ||
    status === 'STALEMATE' ||
    status === 'PERPETUAL_CHECK_LOSS' ||
    status === 'RESIGNED' ||
    status === 'DRAW'
  );
}

/**
 * Returns all strictly legal destination coordinates for the piece at `from`.
 *
 * Layered strictly on top of pseudo-legal move generation (`getPseudoLegalMoves`):
 * - Prevents capturing the opponent's General as an ordinary move.
 * - Simulates each candidate move immutably (`applyBoardMove`).
 * - Rejects any move that triggers Flying General (`areGeneralsFacing`) or leaves own General in check.
 */
export function getLegalMovesForSquare(board: Board, from: Coord): Coord[] {
  if (!isInsideBoard(from.row, from.col)) return [];
  const piece = getPieceAt(board, from.row, from.col);
  if (!piece) return [];

  const candidates = getPseudoLegalMoves(board, from);
  return candidates.filter((to) => {
    const target = getPieceAt(board, to.row, to.col);
    // Opponent's General cannot be captured as an ordinary move
    if (target && target.role === 'GENERAL') {
      return false;
    }

    const nextBoard = applyBoardMove(board, from, to);
    if (areGeneralsFacing(nextBoard)) {
      return false;
    }
    return !isInCheck(nextBoard, piece.color);
  });
}

/**
 * Generates all strictly legal `{ from, to }` moves for `color` without mutating `board`.
 */
export function getAllLegalMoves(board: Board, color: PieceColor): Move[] {
  const legalMoves: Move[] = [];
  for (let row = 0; row < BOARD_ROWS; row += 1) {
    for (let col = 0; col < BOARD_COLS; col += 1) {
      const piece = getPieceAt(board, row, col);
      if (!piece || piece.color !== color) continue;

      const from: Coord = { row, col };
      const destinations = getLegalMovesForSquare(board, from);
      for (const to of destinations) {
        legalMoves.push({ from, to });
      }
    }
  }
  return legalMoves;
}

/**
 * Fast short-circuit check returning true as soon as any legal move exists for `color`.
 */
export function hasAnyLegalMove(board: Board, color: PieceColor): boolean {
  for (let row = 0; row < BOARD_ROWS; row += 1) {
    for (let col = 0; col < BOARD_COLS; col += 1) {
      const piece = getPieceAt(board, row, col);
      if (!piece || piece.color !== color) continue;
      if (getLegalMovesForSquare(board, { row, col }).length > 0) {
        return true;
      }
    }
  }
  return false;
}

/**
 * CHECKMATE: `color` is in check AND has zero legal moves.
 */
export function isCheckmate(board: Board, color: PieceColor): boolean {
  return isInCheck(board, color) && !hasAnyLegalMove(board, color);
}

/**
 * STALEMATE (Khốn bí): `color` is NOT in check AND has zero legal moves.
 * Under official Xiangqi rules (D5), the player with no legal moves loses immediately.
 */
export function isStalemate(board: Board, color: PieceColor): boolean {
  return !isInCheck(board, color) && !hasAnyLegalMove(board, color);
}

/**
 * Evaluates M2.3 board status for `sideToMove` using approved termination priority:
 * 1. CHECKMATE (in check + 0 legal moves -> opponent wins)
 * 2. STALEMATE (not in check + 0 legal moves -> opponent wins, distinct from CHECKMATE)
 * 3. CHECK (in check + >= 1 legal move)
 * 4. PLAYING
 */
export function getGameStatus(board: Board, sideToMove: PieceColor): BoardStatusEvaluation {
  const checkingPieces = getCheckingPieces(board, sideToMove);
  const checked = checkingPieces.length > 0 || isInCheck(board, sideToMove);
  const canMove = hasAnyLegalMove(board, sideToMove);

  if (!canMove) {
    if (checked) {
      return {
        status: 'CHECKMATE',
        winner: getOpponentColor(sideToMove),
        resultReason: 'CHECKMATE',
        inCheckColor: sideToMove,
        checkingPieces,
      };
    }
    return {
      status: 'STALEMATE',
      winner: getOpponentColor(sideToMove),
      resultReason: 'STALEMATE',
      inCheckColor: null,
      checkingPieces: [],
    };
  }

  if (checked) {
    return {
      status: 'CHECK',
      winner: null,
      resultReason: null,
      inCheckColor: sideToMove,
      checkingPieces,
    };
  }

  return {
    status: 'PLAYING',
    winner: null,
    resultReason: null,
    inCheckColor: null,
    checkingPieces: [],
  };
}

/**
 * Returns true if the independent no-capture half-move counter has reached the configured draw limit (D3 / AR-5: 100 half-moves).
 */
export function isMoveLimitDraw(
  noCaptureHalfMoves: number,
  ruleset: RuleSetConfig
): boolean {
  return noCaptureHalfMoves >= ruleset.maxNonCaptureHalfMoves;
}

/**
 * Deterministic 6-level termination priority resolver (AR-4):
 * 1. CHECKMATE
 * 2. STALEMATE
 * 3. DRAW_MUTUAL_REPETITION
 * 4. PERPETUAL_CHECK_LOSS
 * 5. DRAW_REPETITION
 * 6. DRAW_MOVE_LIMIT
 *
 * Non-terminal positions preserve `CHECK` / `PLAYING` along with any active `repetitionWarning`.
 * Insufficient-material automatic draws are intentionally NOT implemented (D4).
 */
export function resolveGameOutcome(
  boardEvaluation: BoardStatusEvaluation,
  repetitionEvaluation: RepetitionEvaluation | null,
  noCaptureHalfMoves: number,
  ruleset: RuleSetConfig
): FullGameOutcome {
  // Priority 1: CHECKMATE
  if (boardEvaluation.status === 'CHECKMATE') {
    return {
      status: 'CHECKMATE',
      winner: boardEvaluation.winner,
      resultReason: 'CHECKMATE',
      inCheckColor: boardEvaluation.inCheckColor,
      repetitionWarning: null,
    };
  }

  // Priority 2: STALEMATE (official Xiangqi loss, D5)
  if (boardEvaluation.status === 'STALEMATE') {
    return {
      status: 'STALEMATE',
      winner: boardEvaluation.winner,
      resultReason: 'STALEMATE',
      inCheckColor: null,
      repetitionWarning: null,
    };
  }

  const repTerminal = repetitionEvaluation?.terminalOutcome ?? null;

  // Priority 3: DRAW_MUTUAL_REPETITION (AR-2: evaluated BEFORE unilateral perpetual-check loss)
  if (repTerminal && repTerminal.resultReason === 'DRAW_MUTUAL_REPETITION') {
    return {
      status: 'DRAW',
      winner: null,
      resultReason: 'DRAW_MUTUAL_REPETITION',
      inCheckColor: boardEvaluation.inCheckColor,
      repetitionWarning: null,
    };
  }

  // Priority 4: PERPETUAL_CHECK_LOSS (D1 / AR-1 / AR-3)
  if (repTerminal && repTerminal.resultReason === 'PERPETUAL_CHECK_LOSS') {
    return {
      status: 'PERPETUAL_CHECK_LOSS',
      winner: repTerminal.winner,
      resultReason: 'PERPETUAL_CHECK_LOSS',
      inCheckColor: boardEvaluation.inCheckColor,
      repetitionWarning: null,
    };
  }

  // Priority 5: DRAW_REPETITION (D2 simplified MVP neutral repetition)
  if (repTerminal && repTerminal.resultReason === 'DRAW_REPETITION') {
    return {
      status: 'DRAW',
      winner: null,
      resultReason: 'DRAW_REPETITION',
      inCheckColor: boardEvaluation.inCheckColor,
      repetitionWarning: null,
    };
  }

  // Priority 6: DRAW_MOVE_LIMIT (D3 / AR-5: 100 half-moves without capture)
  if (isMoveLimitDraw(noCaptureHalfMoves, ruleset)) {
    return {
      status: 'DRAW',
      winner: null,
      resultReason: 'DRAW_MOVE_LIMIT',
      inCheckColor: boardEvaluation.inCheckColor,
      repetitionWarning: null,
    };
  }

  // Non-terminal: CHECK or PLAYING (with active repetition warning if any)
  return {
    status: boardEvaluation.status,
    winner: null,
    resultReason: null,
    inCheckColor: boardEvaluation.inCheckColor,
    repetitionWarning: repetitionEvaluation?.warning ?? null,
  };
}

/**
 * Validates a move request `(from -> to)` against `state` without mutating `state` or `state.board`.
 * Returns exact rejection reason and PRD §13 error code (`GAME_001` / `GAME_002` / `GAME_003`).
 */
export function validateMove(
  state: GameState,
  from: Coord,
  to: Coord
): MoveValidationResult {
  if (isTerminalStatus(state.status)) {
    return { ok: false, reason: 'GAME_OVER', code: 'GAME_003' };
  }

  if (!isInsideBoard(from.row, from.col) || !isInsideBoard(to.row, to.col)) {
    return { ok: false, reason: 'OUT_OF_BOUNDS', code: 'GAME_002' };
  }

  const movingPiece = getPieceAt(state.board, from.row, from.col);
  if (!movingPiece) {
    return { ok: false, reason: 'NO_PIECE', code: 'GAME_002' };
  }

  if (movingPiece.color !== state.currentPlayer) {
    return { ok: false, reason: 'WRONG_TURN', code: 'GAME_001' };
  }

  const target = getPieceAt(state.board, to.row, to.col);
  if (target && (target.color === movingPiece.color || target.role === 'GENERAL')) {
    return { ok: false, reason: 'ILLEGAL_MOVE', code: 'GAME_002' };
  }

  const pseudoMoves = getPseudoLegalMoves(state.board, from);
  if (!pseudoMoves.some((m) => coordsEqual(m, to))) {
    return { ok: false, reason: 'ILLEGAL_MOVE', code: 'GAME_002' };
  }

  // Immutable simulation: verify General safety and Facing Generals rule
  const nextBoard = applyBoardMove(state.board, from, to);
  if (areGeneralsFacing(nextBoard)) {
    return { ok: false, reason: 'FACING_GENERALS', code: 'GAME_002' };
  }
  if (isInCheck(nextBoard, movingPiece.color)) {
    return { ok: false, reason: 'LEAVES_GENERAL_IN_CHECK', code: 'GAME_002' };
  }

  return {
    ok: true,
    piece: movingPiece,
    capturedPiece: target,
    nextBoard,
  };
}

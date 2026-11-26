import {
  cloneBoard,
  createBoardFromPieces,
  createInitialBoard,
  getPlacedPieces,
} from './board.ts';
import {
  DEFAULT_RULESET_CONFIG,
  INITIAL_XIANGQI_FEN,
  getOpponentColor,
} from './constants.ts';
import {
  getPositionKey,
  parseFen,
  serializeBoardPlacement,
  serializeFen,
} from './fen.ts';
import {
  evaluateRepetition,
  rebuildCycleTrackingFromHistory,
} from './repetition.ts';
import {
  getGameStatus,
  isInCheck,
  resolveGameOutcome,
  validateMove,
} from './rules.ts';
import type {
  Board,
  Coord,
  GameErrorCode,
  GameState,
  GameStateSnapshot,
  GameStatus,
  MoveRecord,
  MoveRejectionReason,
  PieceColor,
  RuleSetConfig,
} from './types.ts';

export function isGameOver(status: GameStatus): boolean {
  return (
    status === 'CHECKMATE' ||
    status === 'STALEMATE' ||
    status === 'PERPETUAL_CHECK_LOSS' ||
    status === 'RESIGNED' ||
    status === 'DRAW'
  );
}

export interface CreateGameStateOptions {
  /** Independent WXF FEN field 5 metadata (defaults to 0 or parsed FEN field 5). */
  readonly fenHalfMoveClock?: number;
  /** Independent 100-half-move no-capture counter (AR-5: defaults to 0 on standalone FEN load). */
  readonly noCaptureHalfMoves?: number;
  readonly fullMoveNumber?: number;
  readonly ruleset?: RuleSetConfig;
}

export function createInitialGameState(
  ruleset: RuleSetConfig = DEFAULT_RULESET_CONFIG
): GameState {
  const board = createInitialBoard();
  const initialKey = getPositionKey(board, 'RED');

  return {
    board,
    currentPlayer: 'RED', // Red always moves first in Xiangqi
    moveHistory: [],
    capturedPieces: {
      RED: [],
      BLACK: [],
    },
    status: 'PLAYING',
    winner: null,
    resultReason: null,
    inCheckColor: null,
    repetitionWarning: null,
    lastMove: null,
    fenHalfMoveClock: 0,
    noCaptureHalfMoves: 0,
    fullMoveNumber: 1,
    positionCounts: { [initialKey]: 1 },
    positionHistory: [initialKey],
    cycleCounts: {},
    cycleLastCountedPly: {},
    fen: INITIAL_XIANGQI_FEN,
    ruleset,
  };
}

export function createGameStateFromBoard(
  board: Board,
  currentPlayer: PieceColor = 'RED',
  options: CreateGameStateOptions = {}
): GameState {
  const safeBoard = cloneBoard(board);
  const fenHalfMoveClock = options.fenHalfMoveClock ?? 0;
  const noCaptureHalfMoves = options.noCaptureHalfMoves ?? 0;
  const fullMoveNumber = options.fullMoveNumber ?? 1;
  const ruleset = options.ruleset ?? DEFAULT_RULESET_CONFIG;

  const boardEvaluation = getGameStatus(safeBoard, currentPlayer);
  const outcome = resolveGameOutcome(boardEvaluation, null, noCaptureHalfMoves, ruleset);
  const positionKey = getPositionKey(safeBoard, currentPlayer);
  const fen = serializeFen(safeBoard, currentPlayer, {
    fenHalfMoveClock,
    fullMoveNumber,
  });

  return {
    board: safeBoard,
    currentPlayer,
    moveHistory: [],
    capturedPieces: { RED: [], BLACK: [] },
    status: outcome.status,
    winner: outcome.winner,
    resultReason: outcome.resultReason,
    inCheckColor: outcome.inCheckColor,
    repetitionWarning: null,
    lastMove: null,
    fenHalfMoveClock,
    noCaptureHalfMoves,
    fullMoveNumber,
    positionCounts: { [positionKey]: 1 },
    positionHistory: [positionKey],
    cycleCounts: {},
    cycleLastCountedPly: {},
    fen,
    ruleset,
  };
}

export interface CreateGameStateFromFenOptions {
  /**
   * Independent no-capture rule counter (AR-5).
   * Defaults to `0` when loading a standalone FEN unless explicit metadata is provided.
   */
  readonly noCaptureHalfMoves?: number;
  readonly ruleset?: RuleSetConfig;
}

/**
 * Builds a complete `GameState` from a canonical WXF Xiangqi FEN (or N/B/r alias FEN).
 * Preserves `fenHalfMoveClock` from FEN field 5 while keeping `noCaptureHalfMoves`
 * strictly independent (defaults to `0` unless explicitly provided in `options`).
 */
export function createGameStateFromFen(
  fen: string,
  options: CreateGameStateFromFenOptions = {}
): GameState {
  const parsed = parseFen(fen);
  const noCaptureHalfMoves = options.noCaptureHalfMoves ?? 0;
  if (!Number.isInteger(noCaptureHalfMoves) || noCaptureHalfMoves < 0) {
    throw new Error(`Invalid noCaptureHalfMoves: ${noCaptureHalfMoves}`);
  }

  return createGameStateFromBoard(parsed.board, parsed.currentPlayer, {
    fenHalfMoveClock: parsed.fenHalfMoveClock,
    noCaptureHalfMoves,
    fullMoveNumber: parsed.fullMoveNumber,
    ruleset: options.ruleset,
  });
}

/**
 * Serializes a `GameState` into a JSON-safe snapshot preserving BOTH independent counters
 * (`fenHalfMoveClock` and `noCaptureHalfMoves`) and piece IDs for online save/restore (AR-5).
 */
export function serializeGameState(state: GameState): GameStateSnapshot {
  return {
    fen: state.fen,
    pieces: getPlacedPieces(state.board),
    fenHalfMoveClock: state.fenHalfMoveClock,
    noCaptureHalfMoves: state.noCaptureHalfMoves,
    fullMoveNumber: state.fullMoveNumber,
    moveHistory: [...state.moveHistory],
    capturedPieces: {
      RED: [...state.capturedPieces.RED],
      BLACK: [...state.capturedPieces.BLACK],
    },
    status: state.status,
    winner: state.winner,
    resultReason: state.resultReason,
    repetitionWarning: state.repetitionWarning ? { ...state.repetitionWarning } : null,
    positionHistory: [...state.positionHistory],
    positionCounts: { ...state.positionCounts },
    cycleCounts: { ...state.cycleCounts },
    cycleLastCountedPly: { ...state.cycleLastCountedPly },
  };
}

/**
 * Restores a `GameState` from a saved `GameStateSnapshot`, preserving both independent
 * move counters (`fenHalfMoveClock` and `noCaptureHalfMoves`) and exact cycle repetition state
 * without either counter overwriting the other.
 */
export function restoreGameState(
  snapshot: GameStateSnapshot,
  ruleset: RuleSetConfig = DEFAULT_RULESET_CONFIG
): GameState {
  const parsed = parseFen(snapshot.fen);
  const fenHalfMoveClock = snapshot.fenHalfMoveClock;
  const noCaptureHalfMoves = snapshot.noCaptureHalfMoves;

  if (!Number.isInteger(fenHalfMoveClock) || fenHalfMoveClock < 0) {
    throw new Error(`Invalid snapshot fenHalfMoveClock: ${fenHalfMoveClock}`);
  }
  if (!Number.isInteger(noCaptureHalfMoves) || noCaptureHalfMoves < 0) {
    throw new Error(`Invalid snapshot noCaptureHalfMoves: ${noCaptureHalfMoves}`);
  }

  let restoredBoard = parsed.board;
  if (snapshot.pieces && snapshot.pieces.length > 0) {
    const boardFromPieces = createBoardFromPieces(snapshot.pieces);
    if (
      serializeBoardPlacement(boardFromPieces) ===
      serializeBoardPlacement(parsed.board)
    ) {
      restoredBoard = boardFromPieces;
    }
  }

  const canonicalFen = serializeFen(restoredBoard, parsed.currentPlayer, {
    fenHalfMoveClock,
    fullMoveNumber: snapshot.fullMoveNumber,
  });
  const checked = isInCheck(restoredBoard, parsed.currentPlayer);
  const moveHistory = [...snapshot.moveHistory];
  const lastMove = moveHistory.length > 0 ? (moveHistory[moveHistory.length - 1] ?? null) : null;
  const positionHistory =
    snapshot.positionHistory.length > 0 ? [...snapshot.positionHistory] : [parsed.positionKey];

  let restoredCycleCounts: Record<string, number> = { ...snapshot.cycleCounts };
  let restoredCycleLastCountedPly: Record<string, number>;

  if (snapshot.cycleLastCountedPly) {
    restoredCycleLastCountedPly = { ...snapshot.cycleLastCountedPly };
  } else if (moveHistory.length > 0 && positionHistory.length === moveHistory.length + 1) {
    const rebuilt = rebuildCycleTrackingFromHistory(positionHistory, moveHistory, ruleset);
    restoredCycleLastCountedPly = rebuilt.cycleLastCountedPly;
    if (Object.keys(restoredCycleCounts).length === 0) {
      restoredCycleCounts = rebuilt.cycleCounts;
    }
  } else {
    restoredCycleLastCountedPly = {};
  }

  return {
    board: restoredBoard,
    currentPlayer: parsed.currentPlayer,
    moveHistory,
    capturedPieces: {
      RED: [...snapshot.capturedPieces.RED],
      BLACK: [...snapshot.capturedPieces.BLACK],
    },
    status: snapshot.status,
    winner: snapshot.winner,
    resultReason: snapshot.resultReason,
    inCheckColor: checked ? parsed.currentPlayer : null,
    repetitionWarning: snapshot.repetitionWarning ? { ...snapshot.repetitionWarning } : null,
    lastMove,
    fenHalfMoveClock,
    noCaptureHalfMoves,
    fullMoveNumber: snapshot.fullMoveNumber,
    positionHistory,
    positionCounts:
      Object.keys(snapshot.positionCounts).length > 0
        ? { ...snapshot.positionCounts }
        : { [parsed.positionKey]: 1 },
    cycleCounts: restoredCycleCounts,
    cycleLastCountedPly: restoredCycleLastCountedPly,
    fen: canonicalFen,
    ruleset,
  };
}

export type MoveResult =
  | { readonly ok: true; readonly state: GameState; readonly move: MoveRecord }
  | {
      readonly ok: false;
      readonly reason: MoveRejectionReason;
      readonly code: GameErrorCode;
    };

export function applyMove(state: GameState, from: Coord, to: Coord): MoveResult {
  const validation = validateMove(state, from, to);
  if (!validation.ok) {
    return validation;
  }

  const { piece: movingPiece, capturedPiece, nextBoard } = validation;
  const nextPlayer = getOpponentColor(state.currentPlayer);
  const boardEvaluation = getGameStatus(nextBoard, nextPlayer);
  const opponentInCheck = boardEvaluation.inCheckColor === nextPlayer;

  // AR-5: Maintain both counters strictly independently
  const nextFenHalfMoveClock =
    capturedPiece !== null || movingPiece.role === 'SOLDIER' ? 0 : state.fenHalfMoveClock + 1;
  const nextNoCaptureHalfMoves =
    capturedPiece !== null ? 0 : state.noCaptureHalfMoves + 1;
  const nextFullMoveNumber =
    state.currentPlayer === 'BLACK' ? state.fullMoveNumber + 1 : state.fullMoveNumber;

  const nextPositionKey = getPositionKey(nextBoard, nextPlayer);
  const nextFen = serializeFen(nextBoard, nextPlayer, {
    fenHalfMoveClock: nextFenHalfMoveClock,
    fullMoveNumber: nextFullMoveNumber,
  });

  const moveRecord: MoveRecord = {
    moveNumber: state.moveHistory.length + 1,
    piece: movingPiece,
    from,
    to,
    capturedPiece,
    gaveCheck: opponentInCheck,
    notation: `${from.row},${from.col}->${to.row},${to.col}`,
    positionKey: nextPositionKey,
    fenAfter: nextFen,
  };

  const nextCaptured = {
    RED:
      capturedPiece && capturedPiece.color === 'RED'
        ? [...state.capturedPieces.RED, capturedPiece]
        : state.capturedPieces.RED,
    BLACK:
      capturedPiece && capturedPiece.color === 'BLACK'
        ? [...state.capturedPieces.BLACK, capturedPiece]
        : state.capturedPieces.BLACK,
  };

  const nextMoveHistory = [...state.moveHistory, moveRecord];
  const nextPositionHistory = [...state.positionHistory, nextPositionKey];
  const nextPositionCounts: Record<string, number> = {
    ...state.positionCounts,
    [nextPositionKey]: (state.positionCounts[nextPositionKey] ?? 0) + 1,
  };

  const repetitionEvaluation = evaluateRepetition({
    previousPositionCounts: state.positionCounts,
    positionHistory: nextPositionHistory,
    moveHistory: nextMoveHistory,
    cycleCounts: state.cycleCounts,
    cycleLastCountedPly: state.cycleLastCountedPly,
    previousWarning: state.repetitionWarning,
    ruleset: state.ruleset,
  });

  // AR-4: Deterministic 6-level termination priority
  const outcome = resolveGameOutcome(
    boardEvaluation,
    repetitionEvaluation,
    nextNoCaptureHalfMoves,
    state.ruleset
  );

  const nextState: GameState = {
    board: nextBoard,
    currentPlayer: nextPlayer,
    moveHistory: nextMoveHistory,
    capturedPieces: nextCaptured,
    status: outcome.status,
    winner: outcome.winner,
    resultReason: outcome.resultReason,
    inCheckColor: outcome.inCheckColor,
    repetitionWarning: outcome.repetitionWarning,
    lastMove: moveRecord,
    fenHalfMoveClock: nextFenHalfMoveClock,
    noCaptureHalfMoves: nextNoCaptureHalfMoves,
    fullMoveNumber: nextFullMoveNumber,
    positionCounts: nextPositionCounts,
    positionHistory: nextPositionHistory,
    cycleCounts: repetitionEvaluation.nextCycleCounts,
    cycleLastCountedPly: repetitionEvaluation.nextCycleLastCountedPly,
    fen: nextFen,
    ruleset: state.ruleset,
  };

  return { ok: true, state: nextState, move: moveRecord };
}

export function resignGame(state: GameState, resigningColor: PieceColor): GameState {
  if (isGameOver(state.status)) return state;
  return {
    ...state,
    status: 'RESIGNED',
    winner: getOpponentColor(resigningColor),
    resultReason: 'RESIGN',
    repetitionWarning: null,
  };
}

export function agreeDraw(state: GameState): GameState {
  if (isGameOver(state.status)) return state;
  return {
    ...state,
    status: 'DRAW',
    winner: null,
    resultReason: 'DRAW_AGREED',
    repetitionWarning: null,
  };
}

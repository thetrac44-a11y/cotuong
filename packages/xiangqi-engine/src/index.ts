export {
  BOARD_COLS,
  BOARD_ROWS,
  DEFAULT_RULESET_CONFIG,
  INITIAL_PIECE_COUNT,
  INITIAL_PLACED_PIECES,
  INITIAL_XIANGQI_FEN,
  PIECE_METADATA,
  coordsEqual,
  createPiece,
  getOpponentColor,
  hasCrossedRiver,
  isInsideBoard,
  isInsidePalace,
  isOnHomeSide,
} from './constants.ts';
export type { PieceMetadata } from './constants.ts';
export {
  applyBoardMove,
  cloneBoard,
  countPieces,
  createBoardFromPieces,
  createEmptyBoard,
  createInitialBoard,
  findGeneral,
  getPieceAt,
  getPlacedPieces,
} from './board.ts';
export {
  FenParseError,
  getPositionKey,
  normalizeFen,
  parseFen,
  serializeBoardPlacement,
  serializeFen,
} from './fen.ts';
export type { SerializeFenOptions } from './fen.ts';
export { getPseudoLegalMoves } from './moves.ts';
export {
  areGeneralsFacing,
  getAttackingPieces,
  getCheckingPieces,
  isInCheck,
  isSquareAttacked,
} from './attacks.ts';
export {
  buildCycleStepToken,
  canonicalizeCycleSignature,
  detectClosedCycle,
  evaluateRepetition,
  rebuildCycleTrackingFromHistory,
} from './repetition.ts';
export type {
  CycleClassification,
  DetectedCycle,
  EvaluateRepetitionParams,
  RepetitionEvaluation,
  RepetitionTerminalOutcome,
} from './repetition.ts';
export {
  getAllLegalMoves,
  getGameStatus,
  getLegalMovesForSquare,
  hasAnyLegalMove,
  isCheckmate,
  isMoveLimitDraw,
  isStalemate,
  resolveGameOutcome,
  validateMove,
} from './rules.ts';
export type {
  BoardStatusEvaluation,
  FullGameOutcome,
  MoveValidationResult,
} from './rules.ts';
export {
  agreeDraw,
  applyMove,
  createGameStateFromBoard,
  createGameStateFromFen,
  createInitialGameState,
  isGameOver,
  resignGame,
  restoreGameState,
  serializeGameState,
} from './game.ts';
export type {
  CreateGameStateFromFenOptions,
  CreateGameStateOptions,
  MoveResult,
} from './game.ts';
export type {
  Board,
  BoardState,
  Color,
  Coord,
  GameErrorCode,
  GameResultReason,
  GameState,
  GameStateSnapshot,
  GameStatus,
  Move,
  MoveRecord,
  MoveRejectionReason,
  MutableBoard,
  ParsedXiangqiFen,
  Piece,
  PieceColor,
  PieceRole,
  PieceType,
  PlacedPiece,
  Position,
  RepetitionWarning,
  RepetitionWarningType,
  RuleSetConfig,
} from './types.ts';

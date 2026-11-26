export type PieceColor = 'RED' | 'BLACK';
export type Color = PieceColor;

export type PieceRole =
  | 'GENERAL'
  | 'ADVISOR'
  | 'ELEPHANT'
  | 'HORSE'
  | 'CHARIOT'
  | 'CANNON'
  | 'SOLDIER';
export type PieceType = PieceRole;

export interface Coord {
  /** 0 (Black back rank) .. 9 (Red back rank) */
  readonly row: number;
  /** 0 (left from Red perspective) .. 8 (right from Red perspective) */
  readonly col: number;
}
export type Position = Coord;

export interface Piece {
  readonly id: string;
  readonly color: PieceColor;
  readonly role: PieceRole;
  readonly hanzi: string;
  readonly vietnameseName: string;
}

export interface PlacedPiece extends Piece {
  readonly row: number;
  readonly col: number;
}

/** Immutable 10 rows x 9 cols Xiangqi intersection grid; null indicates an empty intersection. */
export type Board = readonly (readonly (Piece | null)[])[];
export type BoardState = Board;

/** Mutable internal board representation used only while constructing a new board snapshot. */
export type MutableBoard = (Piece | null)[][];

export interface Move {
  readonly from: Position;
  readonly to: Position;
}

export interface MoveRecord extends Move {
  readonly moveNumber: number;
  readonly piece: Piece;
  readonly capturedPiece: Piece | null;
  readonly gaveCheck: boolean;
  /** Vietnamese Xiangqi notation (populated cleanly in M2.5/notation module) */
  readonly notation: string;
  /** Canonical WXF "<boardPlacement> <w|b>" key after this move */
  readonly positionKey: string;
  /** Canonical full WXF FEN after this move */
  readonly fenAfter: string;
}

export type GameStatus =
  | 'PLAYING'
  | 'CHECK'
  | 'CHECKMATE'
  | 'STALEMATE'
  | 'PERPETUAL_CHECK_LOSS'
  | 'RESIGNED'
  | 'DRAW';

export type GameResultReason =
  | 'CHECKMATE'
  | 'STALEMATE'
  | 'PERPETUAL_CHECK_LOSS'
  | 'RESIGN'
  | 'DRAW_AGREED'
  | 'DRAW_MUTUAL_REPETITION'
  | 'DRAW_REPETITION'
  | 'DRAW_MOVE_LIMIT';

export type RepetitionWarningType =
  | 'PERPETUAL_CHECK_WARNING'
  | 'MUTUAL_PERPETUAL_CHECK_WARNING'
  | 'REPETITION_DRAW_WARNING';

export interface RepetitionWarning {
  readonly type: RepetitionWarningType;
  readonly offendingColor: PieceColor | null;
  readonly cycleSignature: string | null;
  readonly positionKey: string;
  readonly occurrenceCount: number;
}

export type MoveRejectionReason =
  | 'GAME_OVER'
  | 'OUT_OF_BOUNDS'
  | 'NO_PIECE'
  | 'WRONG_TURN'
  | 'ILLEGAL_MOVE'
  | 'LEAVES_GENERAL_IN_CHECK'
  | 'FACING_GENERALS';

/** Maps engine rejections to PRD §13 error codes (`GAME_001`..`GAME_003`). */
export type GameErrorCode = 'GAME_001' | 'GAME_002' | 'GAME_003';

export interface RuleSetConfig {
  readonly rulesetId: 'XIANGQI_SOCIAL_MVP_V1';
  readonly stalemateIsLoss: true;
  readonly maxNonCaptureHalfMoves: number;
  readonly neutralRepetitionWarnCount: number;
  readonly neutralRepetitionDrawCount: number;
  readonly autoDrawInsufficientMaterial: false;
}

export interface ParsedXiangqiFen {
  readonly board: Board;
  readonly currentPlayer: PieceColor;
  /** FEN field 5: resets on capture or Soldier move (WXF FEN metadata). */
  readonly fenHalfMoveClock: number;
  /** FEN field 6: starts at 1, increments after Black moves. */
  readonly fullMoveNumber: number;
  /** Normalized canonical WXF FEN string (always K,A,E,R,C,H,P and w/b). */
  readonly canonicalFen: string;
  /** Canonical "<wxfBoard> <w|b>" key for position & cycle tracking. */
  readonly positionKey: string;
}

export interface GameState {
  readonly board: Board;
  readonly currentPlayer: PieceColor;
  readonly moveHistory: readonly MoveRecord[];
  readonly capturedPieces: {
    readonly RED: readonly Piece[];   // Red pieces captured by Black
    readonly BLACK: readonly Piece[]; // Black pieces captured by Red
  };
  readonly status: GameStatus;
  readonly winner: PieceColor | null;
  readonly resultReason: GameResultReason | null;
  readonly inCheckColor: PieceColor | null;
  readonly repetitionWarning: RepetitionWarning | null;
  readonly lastMove: MoveRecord | null;
  /** Independent Counter 1 (AR-5): FEN field 5 — resets on capture OR Soldier move. */
  readonly fenHalfMoveClock: number;
  /** Independent Counter 2 (D3 & AR-5): resets ONLY on capture — triggers DRAW_MOVE_LIMIT at 100. */
  readonly noCaptureHalfMoves: number;
  readonly fullMoveNumber: number;
  readonly positionCounts: Readonly<Record<string, number>>;
  readonly positionHistory: readonly string[];
  readonly cycleCounts: Readonly<Record<string, number>>;
  /** Maps canonical cycle signature -> ply index (`moveHistory.length`) where its occurrence count last incremented. */
  readonly cycleLastCountedPly: Readonly<Record<string, number>>;
  /** Canonical full WXF FEN string for the current state. */
  readonly fen: string;
  readonly ruleset: RuleSetConfig;
}

/** Serializable snapshot preserving both independent move counters & optional piece IDs (AR-5). */
export interface GameStateSnapshot {
  readonly fen: string;
  /** Optional explicit board pieces preserving persistent UI/history piece IDs across restore. */
  readonly pieces?: readonly PlacedPiece[];
  readonly fenHalfMoveClock: number;
  readonly noCaptureHalfMoves: number;
  readonly fullMoveNumber: number;
  readonly moveHistory: readonly MoveRecord[];
  readonly capturedPieces: GameState['capturedPieces'];
  readonly status: GameStatus;
  readonly winner: PieceColor | null;
  readonly resultReason: GameResultReason | null;
  readonly repetitionWarning: RepetitionWarning | null;
  readonly positionHistory: readonly string[];
  readonly positionCounts: Readonly<Record<string, number>>;
  readonly cycleCounts: Readonly<Record<string, number>>;
  /** Optional last-counted ply anchor per cycle signature for exact mid-cycle save/restore. */
  readonly cycleLastCountedPly?: Readonly<Record<string, number>>;
}

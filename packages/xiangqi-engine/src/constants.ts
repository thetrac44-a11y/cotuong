import type {
  Coord,
  Piece,
  PieceColor,
  PieceRole,
  PlacedPiece,
  RuleSetConfig,
} from './types.ts';

export const BOARD_ROWS = 10;
export const BOARD_COLS = 9;
export const INITIAL_PIECE_COUNT = 32;

/**
 * Canonical WXF Xiangqi starting FEN (D6):
 * - Piece letters: K, A, E, R, C, H, P (uppercase = Red, lowercase = Black)
 * - Turn marker: w = Red to move, b = Black to move
 */
export const INITIAL_XIANGQI_FEN =
  'rheakaehr/9/1c5c1/p1p1p1p1p/9/9/P1P1P1P1P/1C5C1/9/RHEAKAEHR w - - 0 1';

export const DEFAULT_RULESET_CONFIG: RuleSetConfig = {
  rulesetId: 'XIANGQI_SOCIAL_MVP_V1',
  stalemateIsLoss: true,
  maxNonCaptureHalfMoves: 100, // 50 complete moves without capture (D3 / AR-5)
  neutralRepetitionWarnCount: 3, // D2: warn on 3rd neutral occurrence
  neutralRepetitionDrawCount: 4, // D2: draw on 4th neutral occurrence
  autoDrawInsufficientMaterial: false, // D4: no automatic material draw in M2
};

export interface PieceMetadata {
  readonly hanzi: string;
  readonly vietnameseName: string;
  readonly idCode: string;
  readonly wxfLetter: string;
}

export const PIECE_METADATA: Readonly<
  Record<PieceColor, Readonly<Record<PieceRole, PieceMetadata>>>
> = {
  RED: {
    GENERAL: { hanzi: '帥', vietnameseName: 'Tướng Đỏ', idCode: 'g', wxfLetter: 'K' },
    ADVISOR: { hanzi: '仕', vietnameseName: 'Sĩ Đỏ', idCode: 'a', wxfLetter: 'A' },
    ELEPHANT: { hanzi: '相', vietnameseName: 'Tượng Đỏ', idCode: 'e', wxfLetter: 'E' },
    CHARIOT: { hanzi: '車', vietnameseName: 'Xe Đỏ', idCode: 'r', wxfLetter: 'R' },
    CANNON: { hanzi: '炮', vietnameseName: 'Pháo Đỏ', idCode: 'c', wxfLetter: 'C' },
    HORSE: { hanzi: '馬', vietnameseName: 'Mã Đỏ', idCode: 'h', wxfLetter: 'H' },
    SOLDIER: { hanzi: '兵', vietnameseName: 'Tốt Đỏ', idCode: 's', wxfLetter: 'P' },
  },
  BLACK: {
    GENERAL: { hanzi: '將', vietnameseName: 'Tướng Đen', idCode: 'g', wxfLetter: 'k' },
    ADVISOR: { hanzi: '士', vietnameseName: 'Sĩ Đen', idCode: 'a', wxfLetter: 'a' },
    ELEPHANT: { hanzi: '象', vietnameseName: 'Tượng Đen', idCode: 'e', wxfLetter: 'e' },
    CHARIOT: { hanzi: '車', vietnameseName: 'Xe Đen', idCode: 'r', wxfLetter: 'r' },
    CANNON: { hanzi: '炮', vietnameseName: 'Pháo Đen', idCode: 'c', wxfLetter: 'c' },
    HORSE: { hanzi: '馬', vietnameseName: 'Mã Đen', idCode: 'h', wxfLetter: 'h' },
    SOLDIER: { hanzi: '卒', vietnameseName: 'Tốt Đen', idCode: 's', wxfLetter: 'p' },
  },
};

export function createPiece(color: PieceColor, role: PieceRole, sequenceIndex: number): Piece {
  const meta = PIECE_METADATA[color][role];
  const colorCode = color === 'RED' ? 'r' : 'b';
  return {
    id: `${colorCode}-${meta.idCode}-${sequenceIndex}`,
    color,
    role,
    hanzi: meta.hanzi,
    vietnameseName: meta.vietnameseName,
  };
}

export function getOpponentColor(color: PieceColor): PieceColor {
  return color === 'RED' ? 'BLACK' : 'RED';
}

export function isInsideBoard(row: number, col: number): boolean {
  return (
    Number.isInteger(row) &&
    Number.isInteger(col) &&
    row >= 0 &&
    row < BOARD_ROWS &&
    col >= 0 &&
    col < BOARD_COLS
  );
}

/**
 * Palace (Cửu Cung):
 * - Black: rows 0..2, cols 3..5
 * - Red:   rows 7..9, cols 3..5
 */
export function isInsidePalace(row: number, col: number, color: PieceColor): boolean {
  if (col < 3 || col > 5) return false;
  return color === 'RED' ? row >= 7 && row <= 9 : row >= 0 && row <= 2;
}

/**
 * Home side of the river:
 * - Black side: rows 0..4
 * - Red side:   rows 5..9
 */
export function isOnHomeSide(row: number, color: PieceColor): boolean {
  return color === 'RED' ? row >= 5 : row <= 4;
}

export function hasCrossedRiver(row: number, color: PieceColor): boolean {
  return !isOnHomeSide(row, color);
}

export function coordsEqual(a: Coord | null, b: Coord | null): boolean {
  if (!a || !b) return false;
  return a.row === b.row && a.col === b.col;
}

/** Official 32-piece Xiangqi opening setup (row 0 = Black, row 9 = Red). */
export const INITIAL_PLACED_PIECES: readonly PlacedPiece[] = [
  // Black back rank (row 0)
  { ...createPiece('BLACK', 'CHARIOT', 1), row: 0, col: 0 },
  { ...createPiece('BLACK', 'HORSE', 1), row: 0, col: 1 },
  { ...createPiece('BLACK', 'ELEPHANT', 1), row: 0, col: 2 },
  { ...createPiece('BLACK', 'ADVISOR', 1), row: 0, col: 3 },
  { ...createPiece('BLACK', 'GENERAL', 1), row: 0, col: 4 },
  { ...createPiece('BLACK', 'ADVISOR', 2), row: 0, col: 5 },
  { ...createPiece('BLACK', 'ELEPHANT', 2), row: 0, col: 6 },
  { ...createPiece('BLACK', 'HORSE', 2), row: 0, col: 7 },
  { ...createPiece('BLACK', 'CHARIOT', 2), row: 0, col: 8 },

  // Black cannons (row 2)
  { ...createPiece('BLACK', 'CANNON', 1), row: 2, col: 1 },
  { ...createPiece('BLACK', 'CANNON', 2), row: 2, col: 7 },

  // Black soldiers (row 3)
  { ...createPiece('BLACK', 'SOLDIER', 1), row: 3, col: 0 },
  { ...createPiece('BLACK', 'SOLDIER', 2), row: 3, col: 2 },
  { ...createPiece('BLACK', 'SOLDIER', 3), row: 3, col: 4 },
  { ...createPiece('BLACK', 'SOLDIER', 4), row: 3, col: 6 },
  { ...createPiece('BLACK', 'SOLDIER', 5), row: 3, col: 8 },

  // Red soldiers (row 6)
  { ...createPiece('RED', 'SOLDIER', 1), row: 6, col: 0 },
  { ...createPiece('RED', 'SOLDIER', 2), row: 6, col: 2 },
  { ...createPiece('RED', 'SOLDIER', 3), row: 6, col: 4 },
  { ...createPiece('RED', 'SOLDIER', 4), row: 6, col: 6 },
  { ...createPiece('RED', 'SOLDIER', 5), row: 6, col: 8 },

  // Red cannons (row 7)
  { ...createPiece('RED', 'CANNON', 1), row: 7, col: 1 },
  { ...createPiece('RED', 'CANNON', 2), row: 7, col: 7 },

  // Red back rank (row 9)
  { ...createPiece('RED', 'CHARIOT', 1), row: 9, col: 0 },
  { ...createPiece('RED', 'HORSE', 1), row: 9, col: 1 },
  { ...createPiece('RED', 'ELEPHANT', 1), row: 9, col: 2 },
  { ...createPiece('RED', 'ADVISOR', 1), row: 9, col: 3 },
  { ...createPiece('RED', 'GENERAL', 1), row: 9, col: 4 },
  { ...createPiece('RED', 'ADVISOR', 2), row: 9, col: 5 },
  { ...createPiece('RED', 'ELEPHANT', 2), row: 9, col: 6 },
  { ...createPiece('RED', 'HORSE', 2), row: 9, col: 7 },
  { ...createPiece('RED', 'CHARIOT', 2), row: 9, col: 8 },
];

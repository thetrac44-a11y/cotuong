import {
  BOARD_COLS,
  BOARD_ROWS,
  INITIAL_PLACED_PIECES,
  isInsideBoard,
} from './constants.ts';
import type {
  Board,
  Coord,
  MutableBoard,
  Piece,
  PieceColor,
  PlacedPiece,
} from './types.ts';

export function createEmptyBoard(): MutableBoard {
  return Array.from({ length: BOARD_ROWS }, () =>
    Array.from({ length: BOARD_COLS }, () => null)
  );
}

export function createBoardFromPieces(pieces: readonly PlacedPiece[]): Board {
  const board = createEmptyBoard();
  for (const placed of pieces) {
    if (!isInsideBoard(placed.row, placed.col)) {
      throw new Error(`Invalid board coordinate (${placed.row}, ${placed.col})`);
    }
    const rowArr = board[placed.row];
    if (rowArr) {
      if (rowArr[placed.col] !== null) {
        throw new Error(
          `Duplicate piece placement at coordinate (${placed.row}, ${placed.col})`
        );
      }
      rowArr[placed.col] = {
        id: placed.id,
        color: placed.color,
        role: placed.role,
        hanzi: placed.hanzi,
        vietnameseName: placed.vietnameseName,
      };
    }
  }
  return board;
}

export function createInitialBoard(): Board {
  return createBoardFromPieces(INITIAL_PLACED_PIECES);
}

export function cloneBoard(board: Board): MutableBoard {
  return board.map((row) => [...row]);
}

export function getPieceAt(board: Board, row: number, col: number): Piece | null {
  if (!isInsideBoard(row, col)) return null;
  return board[row]?.[col] ?? null;
}

export function applyBoardMove(board: Board, from: Coord, to: Coord): Board {
  if (!isInsideBoard(from.row, from.col) || !isInsideBoard(to.row, to.col)) {
    throw new Error(
      `Out-of-bounds move from (${from.row}, ${from.col}) to (${to.row}, ${to.col})`
    );
  }
  const next = cloneBoard(board);
  const movingPiece = getPieceAt(next, from.row, from.col);
  if (!movingPiece) return next;

  const fromRow = next[from.row];
  const toRow = next[to.row];
  if (fromRow && toRow) {
    fromRow[from.col] = null;
    toRow[to.col] = movingPiece;
  }
  return next;
}

export function findGeneral(board: Board, color: PieceColor): Coord | null {
  for (let row = 0; row < BOARD_ROWS; row += 1) {
    for (let col = 0; col < BOARD_COLS; col += 1) {
      const piece = getPieceAt(board, row, col);
      if (piece && piece.color === color && piece.role === 'GENERAL') {
        return { row, col };
      }
    }
  }
  return null;
}

export function getPlacedPieces(board: Board): PlacedPiece[] {
  const result: PlacedPiece[] = [];
  for (let row = 0; row < BOARD_ROWS; row += 1) {
    for (let col = 0; col < BOARD_COLS; col += 1) {
      const piece = getPieceAt(board, row, col);
      if (piece) {
        result.push({ ...piece, row, col });
      }
    }
  }
  return result;
}

export function countPieces(board: Board, color?: PieceColor): number {
  let total = 0;
  for (let row = 0; row < BOARD_ROWS; row += 1) {
    for (let col = 0; col < BOARD_COLS; col += 1) {
      const piece = getPieceAt(board, row, col);
      if (piece && (color === undefined || piece.color === color)) {
        total += 1;
      }
    }
  }
  return total;
}

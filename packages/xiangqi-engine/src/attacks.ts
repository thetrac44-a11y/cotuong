import { findGeneral, getPieceAt } from './board.ts';
import {
  BOARD_COLS,
  BOARD_ROWS,
  getOpponentColor,
  hasCrossedRiver,
  isInsideBoard,
  isInsidePalace,
  isOnHomeSide,
} from './constants.ts';
import type { Board, Coord, PieceColor, PlacedPiece } from './types.ts';

const ORTHOGONAL_DIRS: readonly [number, number][] = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
];

const DIAGONAL_DIRS: readonly [number, number][] = [
  [-1, -1],
  [-1, 1],
  [1, -1],
  [1, 1],
];

/**
 * Reverse L-shaped offsets from a target square to a potentially attacking Horse,
 * paired with the Horse's own blocking leg offset relative to the target square.
 *
 * Example: a Horse at (tr - 2, tc - 1) jumps down-right to (tr, tc) via its leg at (tr - 1, tc - 1).
 */
const REVERSE_HORSE_ATTACKS: readonly {
  readonly dr: number;
  readonly dc: number;
  readonly legDr: number;
  readonly legDc: number;
}[] = [
  { dr: -2, dc: -1, legDr: -1, legDc: -1 },
  { dr: -2, dc: 1, legDr: -1, legDc: 1 },
  { dr: 2, dc: -1, legDr: 1, legDc: -1 },
  { dr: 2, dc: 1, legDr: 1, legDc: 1 },
  { dr: -1, dc: -2, legDr: -1, legDc: -1 },
  { dr: 1, dc: -2, legDr: 1, legDc: -1 },
  { dr: -1, dc: 2, legDr: -1, legDc: 1 },
  { dr: 1, dc: 2, legDr: 1, legDc: 1 },
];

/**
 * General Facing / Flying General rule (Hai tướng đối mặt / Lộ mặt tướng):
 * Returns true if Red General and Black General stand on the same column
 * with zero pieces between them.
 */
export function areGeneralsFacing(board: Board): boolean {
  const redGen = findGeneral(board, 'RED');
  const blackGen = findGeneral(board, 'BLACK');
  if (!redGen || !blackGen) return false;
  if (redGen.col !== blackGen.col) return false;

  const minRow = Math.min(redGen.row, blackGen.row);
  const maxRow = Math.max(redGen.row, blackGen.row);
  for (let row = minRow + 1; row < maxRow; row += 1) {
    if (getPieceAt(board, row, redGen.col) !== null) {
      return false;
    }
  }
  return true;
}

/**
 * Finds all pieces belonging to `byColor` that directly attack `target`.
 *
 * Implemented strictly via directional geometry (completely separate from move generation
 * to guarantee zero recursive dependencies with `getLegalMoves` and O(1) bounded work).
 *
 * Supports all 7 Xiangqi pieces:
 * - Chariot (orthogonal ray, 0 screens)
 * - Cannon (orthogonal ray, exact 1 screen)
 * - Horse (reverse-L geometry with blocked-leg verification)
 * - Soldier (forward step for both colors; horizontal step only after crossing the river)
 * - General (orthogonal 1-step inside palace + Flying General along open file against opposing General)
 * - Advisor (diagonal 1-step inside palace)
 * - Elephant (diagonal 2-point on home side with unblocked elephant eye)
 */
export function getAttackingPieces(
  board: Board,
  target: Coord,
  byColor: PieceColor
): PlacedPiece[] {
  if (!isInsideBoard(target.row, target.col)) {
    return [];
  }

  const attackers: PlacedPiece[] = [];
  const targetOccupant = getPieceAt(board, target.row, target.col);
  const targetIsOpposingGeneral =
    targetOccupant !== null &&
    targetOccupant.role === 'GENERAL' &&
    targetOccupant.color !== byColor;

  // 1. Orthogonal rays: Chariot, Cannon (exact 1 screen), General (1-step palace + Flying General), Soldier
  for (const [dr, dc] of ORTHOGONAL_DIRS) {
    let row = target.row + dr;
    let col = target.col + dc;
    let dist = 1;
    let screens = 0;

    while (row >= 0 && row < BOARD_ROWS && col >= 0 && col < BOARD_COLS) {
      const piece = getPieceAt(board, row, col);
      if (piece !== null) {
        if (screens === 0) {
          if (piece.color === byColor) {
            if (piece.role === 'CHARIOT') {
              attackers.push({ ...piece, row, col });
            } else if (piece.role === 'GENERAL') {
              const isPalaceStep =
                dist === 1 &&
                isInsidePalace(row, col, byColor) &&
                isInsidePalace(target.row, target.col, byColor);
              const isFlyingGeneral = dc === 0 && targetIsOpposingGeneral;
              if (isPalaceStep || isFlyingGeneral) {
                attackers.push({ ...piece, row, col });
              }
            } else if (piece.role === 'SOLDIER' && dist === 1) {
              // Red moves toward decreasing rows (attacks target from row = target.row + 1 -> dr === 1)
              // Black moves toward increasing rows (attacks target from row = target.row - 1 -> dr === -1)
              const isForwardAttack =
                (byColor === 'RED' && dr === 1 && dc === 0) ||
                (byColor === 'BLACK' && dr === -1 && dc === 0);
              const isSidewaysAttack =
                dr === 0 && Math.abs(dc) === 1 && hasCrossedRiver(row, byColor);

              if (isForwardAttack || isSidewaysAttack) {
                attackers.push({ ...piece, row, col });
              }
            }
          }
          // First piece encountered becomes the Cannon screen along this ray
          screens = 1;
        } else {
          // Second piece along the ray: only a Cannon of `byColor` attacks across exact 1 screen
          if (piece.color === byColor && piece.role === 'CANNON') {
            attackers.push({ ...piece, row, col });
          }
          break;
        }
      }

      row += dr;
      col += dc;
      dist += 1;
    }
  }

  // 2. Horse attacks (reverse-L geometry + horse-leg check)
  for (const offset of REVERSE_HORSE_ATTACKS) {
    const hr = target.row + offset.dr;
    const hc = target.col + offset.dc;
    if (!isInsideBoard(hr, hc)) continue;

    const piece = getPieceAt(board, hr, hc);
    if (!piece || piece.color !== byColor || piece.role !== 'HORSE') continue;

    const legRow = target.row + offset.legDr;
    const legCol = target.col + offset.legDc;
    if (getPieceAt(board, legRow, legCol) === null) {
      attackers.push({ ...piece, row: hr, col: hc });
    }
  }

  // 3. Advisor attacks (diagonal 1-step strictly inside `byColor`'s 3x3 palace)
  if (isInsidePalace(target.row, target.col, byColor)) {
    for (const [dr, dc] of DIAGONAL_DIRS) {
      const ar = target.row + dr;
      const ac = target.col + dc;
      if (!isInsidePalace(ar, ac, byColor)) continue;

      const piece = getPieceAt(board, ar, ac);
      if (piece && piece.color === byColor && piece.role === 'ADVISOR') {
        attackers.push({ ...piece, row: ar, col: ac });
      }
    }
  }

  // 4. Elephant attacks (diagonal 2-point strictly on `byColor`'s home side + unblocked elephant eye)
  if (isOnHomeSide(target.row, byColor)) {
    for (const [dr, dc] of DIAGONAL_DIRS) {
      const er = target.row + dr * 2;
      const ec = target.col + dc * 2;
      if (!isInsideBoard(er, ec) || !isOnHomeSide(er, byColor)) continue;

      const piece = getPieceAt(board, er, ec);
      if (!piece || piece.color !== byColor || piece.role !== 'ELEPHANT') continue;

      const eyeRow = target.row + dr;
      const eyeCol = target.col + dc;
      if (getPieceAt(board, eyeRow, eyeCol) === null) {
        attackers.push({ ...piece, row: er, col: ec });
      }
    }
  }

  return attackers;
}

/**
 * Returns true if any piece belonging to `byColor` attacks `target`.
 */
export function isSquareAttacked(
  board: Board,
  target: Coord,
  byColor: PieceColor
): boolean {
  return getAttackingPieces(board, target, byColor).length > 0;
}

/**
 * Returns all enemy pieces currently delivering check to `color`'s General
 * (including an opposing General on the same unobstructed file via Flying General).
 */
export function getCheckingPieces(board: Board, color: PieceColor): PlacedPiece[] {
  const generalPos = findGeneral(board, color);
  if (!generalPos) return [];
  return getAttackingPieces(board, generalPos, getOpponentColor(color));
}

/**
 * Returns true if `color`'s General is currently under attack or exposed via Flying General.
 */
export function isInCheck(board: Board, color: PieceColor): boolean {
  const generalPos = findGeneral(board, color);
  if (!generalPos) return true;
  if (areGeneralsFacing(board)) return true;
  return isSquareAttacked(board, generalPos, getOpponentColor(color));
}

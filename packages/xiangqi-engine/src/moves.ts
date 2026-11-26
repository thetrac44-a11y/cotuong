import { getPieceAt } from './board.ts';
import {
  hasCrossedRiver,
  isInsideBoard,
  isInsidePalace,
  isOnHomeSide,
} from './constants.ts';
import type { Board, Coord, Piece } from './types.ts';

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

const HORSE_STEPS: readonly {
  readonly legRow: number;
  readonly legCol: number;
  readonly targets: readonly [number, number][];
}[] = [
  { legRow: -1, legCol: 0, targets: [[-2, -1], [-2, 1]] },
  { legRow: 1, legCol: 0, targets: [[2, -1], [2, 1]] },
  { legRow: 0, legCol: -1, targets: [[-1, -2], [1, -2]] },
  { legRow: 0, legCol: 1, targets: [[-1, 2], [1, 2]] },
];

function canLandOn(board: Board, row: number, col: number, piece: Piece): boolean {
  if (!isInsideBoard(row, col)) return false;
  const target = getPieceAt(board, row, col);
  return target === null || target.color !== piece.color;
}

/**
 * Generates all pseudo-legal destination coordinates for the piece at `from`.
 * Enforces piece movement, blocking, palace, river, and cannon-screen rules,
 * but does NOT filter out moves that leave own General in check or facing.
 */
export function getPseudoLegalMoves(board: Board, from: Coord): Coord[] {
  const piece = getPieceAt(board, from.row, from.col);
  if (!piece) return [];

  const moves: Coord[] = [];
  const { row, col } = from;

  switch (piece.role) {
    case 'GENERAL': {
      for (const [dr, dc] of ORTHOGONAL_DIRS) {
        const nr = row + dr;
        const nc = col + dc;
        if (isInsidePalace(nr, nc, piece.color) && canLandOn(board, nr, nc, piece)) {
          moves.push({ row: nr, col: nc });
        }
      }
      break;
    }

    case 'ADVISOR': {
      for (const [dr, dc] of DIAGONAL_DIRS) {
        const nr = row + dr;
        const nc = col + dc;
        if (isInsidePalace(nr, nc, piece.color) && canLandOn(board, nr, nc, piece)) {
          moves.push({ row: nr, col: nc });
        }
      }
      break;
    }

    case 'ELEPHANT': {
      for (const [dr, dc] of DIAGONAL_DIRS) {
        const eyeRow = row + dr;
        const eyeCol = col + dc;
        const nr = row + dr * 2;
        const nc = col + dc * 2;

        if (!isInsideBoard(nr, nc)) continue;
        // Elephant cannot cross the river
        if (!isOnHomeSide(nr, piece.color)) continue;
        // Elephant eye blocking (cản mắt tượng)
        if (getPieceAt(board, eyeRow, eyeCol) !== null) continue;

        if (canLandOn(board, nr, nc, piece)) {
          moves.push({ row: nr, col: nc });
        }
      }
      break;
    }

    case 'HORSE': {
      for (const step of HORSE_STEPS) {
        const legRow = row + step.legRow;
        const legCol = col + step.legCol;
        // Horse leg blocking (cản chân mã)
        if (!isInsideBoard(legRow, legCol) || getPieceAt(board, legRow, legCol) !== null) {
          continue;
        }
        for (const [dr, dc] of step.targets) {
          const nr = row + dr;
          const nc = col + dc;
          if (canLandOn(board, nr, nc, piece)) {
            moves.push({ row: nr, col: nc });
          }
        }
      }
      break;
    }

    case 'CHARIOT': {
      for (const [dr, dc] of ORTHOGONAL_DIRS) {
        let nr = row + dr;
        let nc = col + dc;
        while (isInsideBoard(nr, nc)) {
          const occupant = getPieceAt(board, nr, nc);
          if (occupant === null) {
            moves.push({ row: nr, col: nc });
          } else {
            if (occupant.color !== piece.color) {
              moves.push({ row: nr, col: nc });
            }
            break;
          }
          nr += dr;
          nc += dc;
        }
      }
      break;
    }

    case 'CANNON': {
      for (const [dr, dc] of ORTHOGONAL_DIRS) {
        let nr = row + dr;
        let nc = col + dc;
        let screenFound = false;

        while (isInsideBoard(nr, nc)) {
          const occupant = getPieceAt(board, nr, nc);
          if (!screenFound) {
            if (occupant === null) {
              // Non-capturing movement before any screen
              moves.push({ row: nr, col: nc });
            } else {
              // First piece encountered serves as the cannon screen (ngòi pháo)
              screenFound = true;
            }
          } else if (occupant !== null) {
            // First piece beyond the screen can be captured if enemy
            if (occupant.color !== piece.color) {
              moves.push({ row: nr, col: nc });
            }
            break;
          }
          nr += dr;
          nc += dc;
        }
      }
      break;
    }

    case 'SOLDIER': {
      const forward = piece.color === 'RED' ? -1 : 1;
      const fr = row + forward;
      if (canLandOn(board, fr, col, piece)) {
        moves.push({ row: fr, col });
      }
      // Sideways moves unlock only after crossing the river
      if (hasCrossedRiver(row, piece.color)) {
        if (canLandOn(board, row, col - 1, piece)) {
          moves.push({ row, col: col - 1 });
        }
        if (canLandOn(board, row, col + 1, piece)) {
          moves.push({ row, col: col + 1 });
        }
      }
      break;
    }
  }

  return moves;
}

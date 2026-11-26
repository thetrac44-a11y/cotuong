import { createEmptyBoard, getPieceAt } from './board.ts';
import {
  BOARD_COLS,
  BOARD_ROWS,
  PIECE_METADATA,
  createPiece,
  isInsidePalace,
} from './constants.ts';
import type {
  Board,
  ParsedXiangqiFen,
  PieceColor,
  PieceRole,
} from './types.ts';

export class FenParseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'FenParseError';
  }
}

/**
 * Input piece letter lookup:
 * - Canonical WXF letters: K, A, E, R, C, H, P (Red) and k, a, e, r, c, h, p (Black)
 * - Compatibility input aliases (D6): N/n -> HORSE, B/b -> ELEPHANT
 */
const FEN_INPUT_PIECE_MAP: Readonly<
  Record<string, { readonly color: PieceColor; readonly role: PieceRole }>
> = {
  // Canonical WXF Red (uppercase)
  K: { color: 'RED', role: 'GENERAL' },
  A: { color: 'RED', role: 'ADVISOR' },
  E: { color: 'RED', role: 'ELEPHANT' },
  R: { color: 'RED', role: 'CHARIOT' },
  C: { color: 'RED', role: 'CANNON' },
  H: { color: 'RED', role: 'HORSE' },
  P: { color: 'RED', role: 'SOLDIER' },
  // Compatibility aliases Red
  N: { color: 'RED', role: 'HORSE' },
  B: { color: 'RED', role: 'ELEPHANT' },

  // Canonical WXF Black (lowercase)
  k: { color: 'BLACK', role: 'GENERAL' },
  a: { color: 'BLACK', role: 'ADVISOR' },
  e: { color: 'BLACK', role: 'ELEPHANT' },
  r: { color: 'BLACK', role: 'CHARIOT' },
  c: { color: 'BLACK', role: 'CANNON' },
  h: { color: 'BLACK', role: 'HORSE' },
  p: { color: 'BLACK', role: 'SOLDIER' },
  // Compatibility aliases Black
  n: { color: 'BLACK', role: 'HORSE' },
  b: { color: 'BLACK', role: 'ELEPHANT' },
};

/**
 * Serializes only the 9x10 board placement using canonical WXF piece letters
 * (`K, A, E, R, C, H, P` for Red; `k, a, e, r, c, h, p` for Black).
 */
export function serializeBoardPlacement(board: Board): string {
  const rankStrings: string[] = [];

  for (let row = 0; row < BOARD_ROWS; row += 1) {
    let rank = '';
    let emptyRun = 0;

    for (let col = 0; col < BOARD_COLS; col += 1) {
      const piece = getPieceAt(board, row, col);
      if (piece === null) {
        emptyRun += 1;
      } else {
        if (emptyRun > 0) {
          rank += String(emptyRun);
          emptyRun = 0;
        }
        rank += PIECE_METADATA[piece.color][piece.role].wxfLetter;
      }
    }

    if (emptyRun > 0) {
      rank += String(emptyRun);
    }
    rankStrings.push(rank);
  }

  return rankStrings.join('/');
}

/**
 * Canonical position key (`<wxfBoardPlacement> <w|b>`) used for repetition & cycle tracking.
 * Intentionally excludes move clocks so identical positions share one canonical key.
 */
export function getPositionKey(board: Board, currentPlayer: PieceColor): string {
  const turnToken = currentPlayer === 'RED' ? 'w' : 'b';
  return `${serializeBoardPlacement(board)} ${turnToken}`;
}

export interface SerializeFenOptions {
  readonly fenHalfMoveClock?: number;
  readonly fullMoveNumber?: number;
}

/**
 * Exports a canonical 6-field WXF Xiangqi FEN string:
 * `<wxfBoardPlacement> <w|b> - - <fenHalfMoveClock> <fullMoveNumber>`
 *
 * Always normalizes piece letters to WXF (`K, A, E, R, C, H, P`) and side-to-move to `w`/`b`.
 */
export function serializeFen(
  board: Board,
  currentPlayer: PieceColor,
  options: SerializeFenOptions = {}
): string {
  const halfMove = options.fenHalfMoveClock ?? 0;
  const fullMove = options.fullMoveNumber ?? 1;

  if (!Number.isInteger(halfMove) || halfMove < 0) {
    throw new FenParseError(`Invalid fenHalfMoveClock: ${halfMove}`);
  }
  if (!Number.isInteger(fullMove) || fullMove < 1) {
    throw new FenParseError(`Invalid fullMoveNumber: ${fullMove}`);
  }

  return `${getPositionKey(board, currentPlayer)} - - ${halfMove} ${fullMove}`;
}

function parseNonNegativeInt(token: string, fieldName: string): number {
  if (!/^\d+$/.test(token)) {
    throw new FenParseError(`Invalid ${fieldName} field "${token}" in Xiangqi FEN`);
  }
  return Number.parseInt(token, 10);
}

/**
 * Parses a Xiangqi FEN string into a 9x10 `Board`, active side, and FEN clock metadata.
 *
 * Supported formats:
 * - Full 6-field WXF FEN: `<placement> <w|r|b> - - <fenHalfMoveClock> <fullMoveNumber>`
 * - Compact 2-field FEN:  `<placement> <w|r|b>` (defaults clocks to `0` and `1`)
 *
 * Input compatibility aliases (D6):
 * - Piece letters: `N`/`n` -> Horse (`H`/`h`), `B`/`b` -> Elephant (`E`/`e`)
 * - Turn token:    `r` -> Red (`w`)
 *
 * Exported `canonicalFen` and `positionKey` are ALWAYS normalized to canonical WXF format.
 */
export function parseFen(fen: string): ParsedXiangqiFen {
  const trimmed = fen.trim();
  if (!trimmed) {
    throw new FenParseError('Xiangqi FEN string cannot be empty');
  }

  const fields = trimmed.split(/\s+/);
  if (fields.length !== 6 && fields.length !== 2) {
    throw new FenParseError(
      `Expected 6 fields (or compact 2 fields) in Xiangqi FEN, received ${fields.length}`
    );
  }

  const placementField = fields[0] ?? '';
  const turnField = fields[1] ?? '';

  // 1. Validate side-to-move token (`w` canonical Red, `r` Red alias, `b` Black)
  let currentPlayer: PieceColor;
  if (turnField === 'w' || turnField === 'r') {
    currentPlayer = 'RED';
  } else if (turnField === 'b') {
    currentPlayer = 'BLACK';
  } else {
    throw new FenParseError(
      `Invalid side-to-move token "${turnField}" in Xiangqi FEN (expected "w", "r", or "b")`
    );
  }

  // 2. Validate optional fields 3..6 when full 6-field FEN is supplied
  let fenHalfMoveClock = 0;
  let fullMoveNumber = 1;
  if (fields.length === 6) {
    const reserved3 = fields[2];
    const reserved4 = fields[3];
    if (reserved3 !== '-' || reserved4 !== '-') {
      throw new FenParseError(
        `Fields 3 and 4 in Xiangqi FEN must be "-", received "${reserved3}" and "${reserved4}"`
      );
    }
    fenHalfMoveClock = parseNonNegativeInt(fields[4] ?? '', 'fenHalfMoveClock');
    fullMoveNumber = parseNonNegativeInt(fields[5] ?? '', 'fullMoveNumber');
    if (fullMoveNumber < 1) {
      throw new FenParseError(`fullMoveNumber must be >= 1, received ${fullMoveNumber}`);
    }
  }

  // 3. Parse 10 ranks x 9 files strictly
  const ranks = placementField.split('/');
  if (ranks.length !== BOARD_ROWS) {
    throw new FenParseError(
      `Xiangqi FEN must have exactly ${BOARD_ROWS} ranks, received ${ranks.length}`
    );
  }

  const board = createEmptyBoard();
  const roleCounters: Record<PieceColor, Record<PieceRole, number>> = {
    RED: { GENERAL: 0, ADVISOR: 0, ELEPHANT: 0, CHARIOT: 0, CANNON: 0, HORSE: 0, SOLDIER: 0 },
    BLACK: { GENERAL: 0, ADVISOR: 0, ELEPHANT: 0, CHARIOT: 0, CANNON: 0, HORSE: 0, SOLDIER: 0 },
  };

  for (let row = 0; row < BOARD_ROWS; row += 1) {
    const rankStr = ranks[row] ?? '';
    if (!rankStr) {
      throw new FenParseError(`Rank ${row} in Xiangqi FEN is empty`);
    }

    let col = 0;
    for (const ch of rankStr) {
      if (ch >= '1' && ch <= '9') {
        col += Number.parseInt(ch, 10);
        if (col > BOARD_COLS) {
          throw new FenParseError(
            `Rank ${row} exceeds ${BOARD_COLS} files in Xiangqi FEN ("${rankStr}")`
          );
        }
        continue;
      }

      const spec = FEN_INPUT_PIECE_MAP[ch];
      if (!spec) {
        throw new FenParseError(
          `Unknown piece symbol "${ch}" at rank ${row} in Xiangqi FEN`
        );
      }
      if (col >= BOARD_COLS) {
        throw new FenParseError(
          `Rank ${row} exceeds ${BOARD_COLS} files in Xiangqi FEN ("${rankStr}")`
        );
      }

      if (spec.role === 'GENERAL' && !isInsidePalace(row, col, spec.color)) {
        throw new FenParseError(
          `${spec.color} General at (${row}, ${col}) is outside its 3x3 palace`
        );
      }

      roleCounters[spec.color][spec.role] += 1;
      const piece = createPiece(spec.color, spec.role, roleCounters[spec.color][spec.role]);
      const rowArr = board[row];
      if (rowArr) {
        rowArr[col] = piece;
      }
      col += 1;
    }

    if (col !== BOARD_COLS) {
      throw new FenParseError(
        `Rank ${row} has ${col} files instead of ${BOARD_COLS} in Xiangqi FEN ("${rankStr}")`
      );
    }
  }

  // 4. Verify both Generals exist uniquely
  if (roleCounters.RED.GENERAL !== 1) {
    throw new FenParseError(
      `Xiangqi FEN must contain exactly 1 Red General (K), found ${roleCounters.RED.GENERAL}`
    );
  }
  if (roleCounters.BLACK.GENERAL !== 1) {
    throw new FenParseError(
      `Xiangqi FEN must contain exactly 1 Black General (k), found ${roleCounters.BLACK.GENERAL}`
    );
  }

  const positionKey = getPositionKey(board, currentPlayer);
  const canonicalFen = serializeFen(board, currentPlayer, {
    fenHalfMoveClock,
    fullMoveNumber,
  });

  return {
    board,
    currentPlayer,
    fenHalfMoveClock,
    fullMoveNumber,
    canonicalFen,
    positionKey,
  };
}

/** Parses any supported Xiangqi FEN (canonical or N/B/r alias) and returns canonical WXF FEN. */
export function normalizeFen(fen: string): string {
  return parseFen(fen).canonicalFen;
}

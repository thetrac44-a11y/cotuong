export type {
  Board,
  Coord,
  GameState,
  GameStatus,
  MoveRecord,
  Piece,
  PieceColor,
  PieceRole,
  PlacedPiece,
} from '@xiangqi-social/xiangqi-engine';

import type { PlacedPiece } from '@xiangqi-social/xiangqi-engine';

/** Backwards-compatible alias for display components */
export type DisplayPiece = PlacedPiece;

import type { DisplayPiece } from './types';

/**
 * Official 32-piece Xiangqi starting layout on the 9x10 intersection grid.
 * Row 0 = Black back rank (top), Row 9 = Red back rank (bottom).
 * Milestone 1 uses this strictly for visual display (no chess movement yet).
 */
export const STARTING_PIECES: DisplayPiece[] = [
  // Black back rank (row 0)
  { id: 'b-r-1', color: 'BLACK', role: 'CHARIOT', hanzi: '車', vietnameseName: 'Xe Đen', row: 0, col: 0 },
  { id: 'b-h-1', color: 'BLACK', role: 'HORSE', hanzi: '馬', vietnameseName: 'Mã Đen', row: 0, col: 1 },
  { id: 'b-e-1', color: 'BLACK', role: 'ELEPHANT', hanzi: '象', vietnameseName: 'Tượng Đen', row: 0, col: 2 },
  { id: 'b-a-1', color: 'BLACK', role: 'ADVISOR', hanzi: '士', vietnameseName: 'Sĩ Đen', row: 0, col: 3 },
  { id: 'b-g-1', color: 'BLACK', role: 'GENERAL', hanzi: '將', vietnameseName: 'Tướng Đen', row: 0, col: 4 },
  { id: 'b-a-2', color: 'BLACK', role: 'ADVISOR', hanzi: '士', vietnameseName: 'Sĩ Đen', row: 0, col: 5 },
  { id: 'b-e-2', color: 'BLACK', role: 'ELEPHANT', hanzi: '象', vietnameseName: 'Tượng Đen', row: 0, col: 6 },
  { id: 'b-h-2', color: 'BLACK', role: 'HORSE', hanzi: '馬', vietnameseName: 'Mã Đen', row: 0, col: 7 },
  { id: 'b-r-2', color: 'BLACK', role: 'CHARIOT', hanzi: '車', vietnameseName: 'Xe Đen', row: 0, col: 8 },

  // Black cannons (row 2)
  { id: 'b-c-1', color: 'BLACK', role: 'CANNON', hanzi: '炮', vietnameseName: 'Pháo Đen', row: 2, col: 1 },
  { id: 'b-c-2', color: 'BLACK', role: 'CANNON', hanzi: '炮', vietnameseName: 'Pháo Đen', row: 2, col: 7 },

  // Black soldiers (row 3)
  { id: 'b-s-1', color: 'BLACK', role: 'SOLDIER', hanzi: '卒', vietnameseName: 'Tốt Đen', row: 3, col: 0 },
  { id: 'b-s-2', color: 'BLACK', role: 'SOLDIER', hanzi: '卒', vietnameseName: 'Tốt Đen', row: 3, col: 2 },
  { id: 'b-s-3', color: 'BLACK', role: 'SOLDIER', hanzi: '卒', vietnameseName: 'Tốt Đen', row: 3, col: 4 },
  { id: 'b-s-4', color: 'BLACK', role: 'SOLDIER', hanzi: '卒', vietnameseName: 'Tốt Đen', row: 3, col: 6 },
  { id: 'b-s-5', color: 'BLACK', role: 'SOLDIER', hanzi: '卒', vietnameseName: 'Tốt Đen', row: 3, col: 8 },

  // Red soldiers (row 6)
  { id: 'r-s-1', color: 'RED', role: 'SOLDIER', hanzi: '兵', vietnameseName: 'Tốt Đỏ', row: 6, col: 0 },
  { id: 'r-s-2', color: 'RED', role: 'SOLDIER', hanzi: '兵', vietnameseName: 'Tốt Đỏ', row: 6, col: 2 },
  { id: 'r-s-3', color: 'RED', role: 'SOLDIER', hanzi: '兵', vietnameseName: 'Tốt Đỏ', row: 6, col: 4 },
  { id: 'r-s-4', color: 'RED', role: 'SOLDIER', hanzi: '兵', vietnameseName: 'Tốt Đỏ', row: 6, col: 6 },
  { id: 'r-s-5', color: 'RED', role: 'SOLDIER', hanzi: '兵', vietnameseName: 'Tốt Đỏ', row: 6, col: 8 },

  // Red cannons (row 7)
  { id: 'r-c-1', color: 'RED', role: 'CANNON', hanzi: '炮', vietnameseName: 'Pháo Đỏ', row: 7, col: 1 },
  { id: 'r-c-2', color: 'RED', role: 'CANNON', hanzi: '炮', vietnameseName: 'Pháo Đỏ', row: 7, col: 7 },

  // Red back rank (row 9)
  { id: 'r-r-1', color: 'RED', role: 'CHARIOT', hanzi: '車', vietnameseName: 'Xe Đỏ', row: 9, col: 0 },
  { id: 'r-h-1', color: 'RED', role: 'HORSE', hanzi: '馬', vietnameseName: 'Mã Đỏ', row: 9, col: 1 },
  { id: 'r-e-1', color: 'RED', role: 'ELEPHANT', hanzi: '相', vietnameseName: 'Tượng Đỏ', row: 9, col: 2 },
  { id: 'r-a-1', color: 'RED', role: 'ADVISOR', hanzi: '仕', vietnameseName: 'Sĩ Đỏ', row: 9, col: 3 },
  { id: 'r-g-1', color: 'RED', role: 'GENERAL', hanzi: '帥', vietnameseName: 'Tướng Đỏ', row: 9, col: 4 },
  { id: 'r-a-2', color: 'RED', role: 'ADVISOR', hanzi: '仕', vietnameseName: 'Sĩ Đỏ', row: 9, col: 5 },
  { id: 'r-e-2', color: 'RED', role: 'ELEPHANT', hanzi: '相', vietnameseName: 'Tượng Đỏ', row: 9, col: 6 },
  { id: 'r-h-2', color: 'RED', role: 'HORSE', hanzi: '馬', vietnameseName: 'Mã Đỏ', row: 9, col: 7 },
  { id: 'r-r-2', color: 'RED', role: 'CHARIOT', hanzi: '車', vietnameseName: 'Xe Đỏ', row: 9, col: 8 },
];

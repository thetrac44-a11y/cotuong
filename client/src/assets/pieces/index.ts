import type { PieceColor, PieceRole } from '../../features/game/types';

import blackAdvisor from './black-advisor.svg';
import blackCannon from './black-cannon.svg';
import blackElephant from './black-elephant.svg';
import blackGeneral from './black-general.svg';
import blackHorse from './black-horse.svg';
import blackPawn from './black-pawn.svg';
import blackRook from './black-rook.svg';
import redAdvisor from './red-advisor.svg';
import redCannon from './red-cannon.svg';
import redElephant from './red-elephant.svg';
import redGeneral from './red-general.svg';
import redHorse from './red-horse.svg';
import redPawn from './red-pawn.svg';
import redRook from './red-rook.svg';

const PIECE_SVG_MAP: Record<PieceColor, Record<PieceRole, string>> = {
  RED: {
    GENERAL: redGeneral,
    ADVISOR: redAdvisor,
    ELEPHANT: redElephant,
    CHARIOT: redRook,
    HORSE: redHorse,
    CANNON: redCannon,
    SOLDIER: redPawn,
  },
  BLACK: {
    GENERAL: blackGeneral,
    ADVISOR: blackAdvisor,
    ELEPHANT: blackElephant,
    CHARIOT: blackRook,
    HORSE: blackHorse,
    CANNON: blackCannon,
    SOLDIER: blackPawn,
  },
};

export function getPieceSvgAsset(color: PieceColor, role: PieceRole): string {
  return PIECE_SVG_MAP[color][role];
}

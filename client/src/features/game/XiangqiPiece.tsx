import type { CSSProperties } from 'react';
import { getPieceSvgAsset } from '../../assets/pieces';
import type { Coord, Piece, PlacedPiece } from './types';
import type { ActivePieceMove } from './useBoardAnimations';

interface XiangqiPieceProps {
  piece: PlacedPiece;
  cx: number;
  cy: number;
  /** SVG box size in board units; visible piece disc is ~87.2% of this (~75% of cell spacing) */
  size: number;
  selected: boolean;
  isCaptureTarget: boolean;
  isInCheck: boolean;
  isInteractive: boolean;
  shadowGradientId: string;
  activeMove?: ActivePieceMove;
  onSelectSquare: (coord: Coord) => void;
  onMoveAnimationEnd?: (pieceId: string, moveKey: string) => void;
}

type AnimationStyleVars = CSSProperties & {
  '--move-dx'?: string;
  '--move-dy'?: string;
  '--start-lift'?: string;
  '--start-scale'?: string;
  '--start-shadow-opacity'?: string;
  '--start-shadow-x'?: string;
  '--start-shadow-y'?: string;
  '--start-shadow-scale'?: string;
};

export function XiangqiPiece({
  piece,
  cx,
  cy,
  size,
  selected,
  isCaptureTarget,
  isInCheck,
  isInteractive,
  shadowGradientId,
  activeMove,
  onSelectSquare,
  onMoveAnimationEnd,
}: XiangqiPieceProps) {
  const half = size / 2;
  const assetHref = getPieceSvgAsset(piece.color, piece.role);
  const isRed = piece.color === 'RED';
  const isFlying = activeMove !== undefined;

  const handleActivate = () => {
    onSelectSquare({ row: piece.row, col: piece.col });
  };

  // Pass exact origin-to-destination offsets via CSS vars so flight starts without any visual jump
  const flightVars: AnimationStyleVars | undefined = activeMove
    ? {
        '--move-dx': `${activeMove.dx}px`,
        '--move-dy': `${activeMove.dy}px`,
        '--start-lift': activeMove.startedFromSelected ? '-5px' : '0px',
        '--start-scale': activeMove.startedFromSelected ? '1.05' : '1',
        '--start-shadow-opacity': activeMove.startedFromSelected ? '0.38' : '0',
        '--start-shadow-x': activeMove.startedFromSelected ? '1.2px' : '0px',
        '--start-shadow-y': activeMove.startedFromSelected ? '5px' : '1px',
        '--start-shadow-scale': activeMove.startedFromSelected ? '1.04' : '0.94',
      }
    : undefined;

  const shadowClassName = isFlying
    ? 'xiangqi-shadow-flight'
    : selected
      ? 'xiangqi-piece-shadow xiangqi-piece-shadow--selected'
      : 'xiangqi-piece-shadow';

  const bodyClassName = isFlying
    ? 'xiangqi-piece-flight'
    : selected
      ? 'xiangqi-piece-lift xiangqi-piece-lift--selected'
      : 'xiangqi-piece-lift';

  return (
    <g
      style={{ transform: `translate(${cx}px, ${cy}px)` }}
      onClick={(e) => {
        e.stopPropagation();
        handleActivate();
      }}
      className={[
        'group focus:outline-none',
        isInteractive ? 'cursor-pointer' : 'cursor-default',
      ].join(' ')}
      role="button"
      tabIndex={isInteractive ? 0 : -1}
      aria-label={`${piece.vietnameseName} (${piece.hanzi}) tại hàng ${piece.row + 1}, cột ${piece.col + 1}`}
      aria-pressed={selected}
      data-piece-id={piece.id}
      data-selected={selected ? 'true' : undefined}
      data-moving={isFlying ? 'true' : undefined}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleActivate();
        }
      }}
    >
      {/* Ground-plane soft shadow beneath the piece when selected or lifted in flight */}
      <g
        key={`shadow-${activeMove?.restartNonce ?? 0}`}
        className={shadowClassName}
        style={flightVars}
        pointerEvents="none"
      >
        <ellipse
          cx="0"
          cy="1.2"
          rx={size * 0.455}
          ry={size * 0.425}
          fill={`url(#${shadowGradientId})`}
        />
      </g>

      {/* Elevated piece body layer (handles smooth selection lift and 3-stage Lift -> Move -> Land) */}
      <g
        key={`body-${activeMove?.restartNonce ?? 0}`}
        className={bodyClassName}
        style={flightVars}
        onAnimationEnd={(e) => {
          if (activeMove && e.animationName === 'xiangqi-piece-flight') {
            onMoveAnimationEnd?.(piece.id, activeMove.key);
          }
        }}
      >
        {/* Subtle in-check ring around threatened General */}
        {isInCheck && (
          <circle
            cx="0"
            cy="-0.8"
            r={size * 0.485}
            fill="none"
            stroke="#B52A25"
            strokeWidth="2.6"
            opacity="0.9"
          />
        )}

        {/* Subtle gold/cinnabar outline around selected piece */}
        {selected && (
          <circle
            cx="0"
            cy="-0.8"
            r={size * 0.48}
            fill="none"
            stroke={isRed ? '#B52A25' : '#B88745'}
            strokeWidth="2.3"
            opacity="0.92"
          />
        )}

        {/* Subtle dashed cinnabar ring indicating capturable enemy piece */}
        {isCaptureTarget && (
          <circle
            cx="0"
            cy="-0.8"
            r={size * 0.49}
            fill="none"
            stroke="#B52A25"
            strokeWidth="2.1"
            strokeDasharray="6 4"
            opacity="0.86"
          />
        )}

        {/* Standalone handcrafted wooden vector SVG Xiangqi piece */}
        <image
          href={assetHref}
          x={-half}
          y={-half}
          width={size}
          height={size}
          className={isInteractive ? 'transition-opacity duration-150 group-hover:opacity-95' : ''}
        />
      </g>
    </g>
  );
}

interface CapturingXiangqiPieceProps {
  captureKey: string;
  piece: Piece;
  cx: number;
  cy: number;
  size: number;
  onCaptureAnimationEnd: (captureKey: string) => void;
}

/**
 * Ghost exit layer for a captured piece: gently shrinks & fades as the attacking piece lands,
 * then unmounts cleanly so captured pieces never remain visible.
 */
export function CapturingXiangqiPiece({
  captureKey,
  piece,
  cx,
  cy,
  size,
  onCaptureAnimationEnd,
}: CapturingXiangqiPieceProps) {
  const half = size / 2;
  const assetHref = getPieceSvgAsset(piece.color, piece.role);

  return (
    <g
      style={{ transform: `translate(${cx}px, ${cy}px)` }}
      pointerEvents="none"
      aria-hidden="true"
      data-capturing-piece-id={piece.id}
    >
      <g
        className="xiangqi-piece-capture"
        onAnimationEnd={(e) => {
          if (e.animationName === 'xiangqi-piece-capture') {
            onCaptureAnimationEnd(captureKey);
          }
        }}
      >
        <image href={assetHref} x={-half} y={-half} width={size} height={size} />
      </g>
    </g>
  );
}

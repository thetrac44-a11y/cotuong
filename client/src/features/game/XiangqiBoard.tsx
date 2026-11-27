import { useId, useMemo } from 'react';
import { coordsEqual } from '@xiangqi-social/xiangqi-engine';
import type { Coord, MoveRecord, PieceColor, PlacedPiece } from './types';
import { useBoardAnimations } from './useBoardAnimations';
import { CapturingXiangqiPiece, XiangqiPiece } from './XiangqiPiece';

interface XiangqiBoardProps {
  pieces: readonly PlacedPiece[];
  currentPlayer: PieceColor;
  selectedCoord: Coord | null;
  legalMoves: readonly Coord[];
  lastMove: MoveRecord | null;
  inCheckColor: PieceColor | null;
  isGameOver: boolean;
  onSquareClick: (coord: Coord) => void;
}

const CELL = 64;
const MARGIN = 52;
const COLS = 9; // 9 vertical lines (0..8)
const ROWS = 10; // 10 horizontal lines (0..9)

/**
 * Default piece diameter = 75% of grid intersection spacing (target 72-78%).
 * Visible top wooden disc inside the 0..100 SVG viewBox is 87.2% diameter (r = 43.6),
 * so PIECE_BOX_SIZE = (CELL * 0.75) / 0.872 = ~55.05 -> exact 48.0 visible disc diameter.
 */
const PIECE_CELL_RATIO = 0.75;
const SVG_VISIBLE_DISC_RATIO = 0.872;
const PIECE_BOX_SIZE = (CELL * PIECE_CELL_RATIO) / SVG_VISIBLE_DISC_RATIO;

const GRID_W = (COLS - 1) * CELL; // 512
const GRID_H = (ROWS - 1) * CELL; // 576
const VIEW_W = GRID_W + MARGIN * 2; // 616
const VIEW_H = GRID_H + MARGIN * 2; // 680

const xOf = (col: number) => MARGIN + col * CELL;
const yOf = (row: number) => MARGIN + row * CELL;

/** Traditional corner anchor points for Cannons & Soldiers */
const STAR_POINTS: Array<{ row: number; col: number; left: boolean; right: boolean }> = [
  // Black cannons
  { row: 2, col: 1, left: true, right: true },
  { row: 2, col: 7, left: true, right: true },
  // Black soldiers
  { row: 3, col: 0, left: false, right: true },
  { row: 3, col: 2, left: true, right: true },
  { row: 3, col: 4, left: true, right: true },
  { row: 3, col: 6, left: true, right: true },
  { row: 3, col: 8, left: true, right: false },
  // Red soldiers
  { row: 6, col: 0, left: false, right: true },
  { row: 6, col: 2, left: true, right: true },
  { row: 6, col: 4, left: true, right: true },
  { row: 6, col: 6, left: true, right: true },
  { row: 6, col: 8, left: true, right: false },
  // Red cannons
  { row: 7, col: 1, left: true, right: true },
  { row: 7, col: 7, left: true, right: true },
];

const LINE_COLOR = '#705334';

function StarMarker({
  row,
  col,
  left,
  right,
}: {
  row: number;
  col: number;
  left: boolean;
  right: boolean;
}) {
  const cx = xOf(col);
  const cy = yOf(row);
  const gap = 5;
  const len = 9.5;

  const segments: string[] = [];
  if (left) {
    segments.push(`M ${cx - gap - len} ${cy - gap} H ${cx - gap} V ${cy - gap - len}`);
    segments.push(`M ${cx - gap - len} ${cy + gap} H ${cx - gap} V ${cy + gap + len}`);
  }
  if (right) {
    segments.push(`M ${cx + gap + len} ${cy - gap} H ${cx + gap} V ${cy - gap - len}`);
    segments.push(`M ${cx + gap + len} ${cy + gap} H ${cx + gap} V ${cy + gap + len}`);
  }

  return (
    <path
      d={segments.join(' ')}
      fill="none"
      stroke={LINE_COLOR}
      strokeWidth="1.25"
      strokeOpacity="0.82"
    />
  );
}

/** Very subtle muted-bronze corner brackets for the last-move squares */
function LastMoveCorners({ coord, isOrigin }: { coord: Coord; isOrigin: boolean }) {
  const cx = xOf(coord.col);
  const cy = yOf(coord.row);
  const offset = 25.5;
  const arm = 7.5;

  const d = [
    `M ${cx - offset} ${cy - offset + arm} V ${cy - offset} H ${cx - offset + arm}`,
    `M ${cx + offset - arm} ${cy - offset} H ${cx + offset} V ${cy - offset + arm}`,
    `M ${cx - offset} ${cy + offset - arm} V ${cy + offset} H ${cx - offset + arm}`,
    `M ${cx + offset - arm} ${cy + offset} H ${cx + offset} V ${cy + offset - arm}`,
  ].join(' ');

  return (
    <g pointerEvents="none">
      <path
        d={d}
        fill="none"
        stroke="#8A6331"
        strokeWidth="1.7"
        strokeOpacity={isOrigin ? 0.52 : 0.72}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {isOrigin && (
        <circle cx={cx} cy={cy} r="3.2" fill="#8A6331" fillOpacity="0.45" />
      )}
    </g>
  );
}

/** Brief, restrained antique-gold landing glow under the destination intersection */
function LandingDestinationHighlight({
  coord,
  glowGradientId,
}: {
  coord: Coord;
  glowGradientId: string;
}) {
  const cx = xOf(coord.col);
  const cy = yOf(coord.row);

  return (
    <g
      style={{ transform: `translate(${cx}px, ${cy}px)` }}
      pointerEvents="none"
      aria-hidden="true"
      data-landing-highlight="true"
    >
      <g className="xiangqi-landing-glow">
        <circle cx="0" cy="0" r="30.5" fill={`url(#${glowGradientId})`} />
        <circle
          cx="0"
          cy="0"
          r="26.8"
          fill="none"
          stroke="#C89B46"
          strokeWidth="1.65"
          strokeOpacity="0.62"
        />
      </g>
    </g>
  );
}

/** Subtle organic wood grain strokes to give the board natural matte timber texture */
const WOOD_GRAIN_Y = [18, 46, 82, 118, 158, 196, 238, 282, 326, 368, 412, 456, 502, 548, 594, 642];

export function XiangqiBoard({
  pieces,
  currentPlayer,
  selectedCoord,
  legalMoves,
  lastMove,
  inCheckColor,
  isGameOver,
  onSquareClick,
}: XiangqiBoardProps) {
  // Unique gradient IDs per mounted board prevent SVG <defs> collisions between desktop & mobile layouts
  const uniquePrefix = useId().replace(/:/g, '');
  const liftShadowGradId = `xq-lift-shadow-${uniquePrefix}`;
  const landingGlowGradId = `xq-landing-glow-${uniquePrefix}`;

  const {
    activeMoves,
    capturingPieces,
    landingHighlight,
    completeMoveAnimation,
    completeCaptureAnimation,
  } = useBoardAnimations({
    lastMove,
    selectedCoord,
    pieces,
    xOf,
    yOf,
  });

  const occupiedKeys = useMemo(() => {
    const set = new Set<string>();
    for (const p of pieces) {
      set.add(`${p.row},${p.col}`);
    }
    return set;
  }, [pieces]);

  const legalKeySet = useMemo(() => {
    const set = new Set<string>();
    for (const m of legalMoves) {
      set.add(`${m.row},${m.col}`);
    }
    return set;
  }, [legalMoves]);

  /**
   * Paint ordering:
   * - Actively flying pieces always paint on top (priority 2) so they pass cleanly over other pieces.
   * - The last-moved piece stays on top (priority 1) after landing so no DOM reorder occurs at flight end.
   * - Stationary & selected pieces keep a stable ID order (priority 0) so CSS selection lift/lower
   *   transitions are never cancelled by SVG DOM re-insertion.
   */
  const orderedPieces = useMemo(() => {
    const lastMovedId = lastMove?.piece.id;
    return [...pieces].sort((a, b) => {
      const aRank = activeMoves.has(a.id) ? 2 : a.id === lastMovedId ? 1 : 0;
      const bRank = activeMoves.has(b.id) ? 2 : b.id === lastMovedId ? 1 : 0;
      if (aRank !== bRank) return aRank - bRank;
      return a.id.localeCompare(b.id);
    });
  }, [pieces, activeMoves, lastMove]);

  // Empty legal destinations receive subtle intersection markers
  const emptyLegalDestinations = useMemo(
    () => legalMoves.filter((m) => !occupiedKeys.has(`${m.row},${m.col}`)),
    [legalMoves, occupiedKeys]
  );

  return (
    <div className="w-full max-w-[460px] md:max-w-[592px] lg:max-w-none mx-auto lg:w-[min(100%,calc((100dvh-68px)*616/680),880px)] aspect-[616/680]">
      <div className="xiangqi-board-rim w-full h-full rounded-[10px] p-[5px] sm:p-[6px]">
        <div className="xiangqi-board-wood w-full h-full rounded-[6px] p-1 sm:p-1.5 border border-[#80623C]/45 flex items-center justify-center">
          <svg
            viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
            preserveAspectRatio="xMidYMid meet"
            className="w-full h-full block select-none"
            role="img"
            aria-label="Bàn cờ tướng tiêu chuẩn 9 đường dọc, 10 đường ngang"
            onClick={(e) => {
              if (!selectedCoord) return;

              // Map click to nearest grid intersection so illegal empty-square attempts report invalid_move
              const svgRect = e.currentTarget.getBoundingClientRect();
              if (svgRect.width > 0 && svgRect.height > 0) {
                const svgX = ((e.clientX - svgRect.left) / svgRect.width) * VIEW_W;
                const svgY = ((e.clientY - svgRect.top) / svgRect.height) * VIEW_H;
                const col = Math.round((svgX - MARGIN) / CELL);
                const row = Math.round((svgY - MARGIN) / CELL);

                if (
                  col >= 0 &&
                  col < COLS &&
                  row >= 0 &&
                  row < ROWS &&
                  Math.hypot(svgX - xOf(col), svgY - yOf(row)) <= 24 &&
                  !(row === selectedCoord.row && col === selectedCoord.col)
                ) {
                  onSquareClick({ row, col });
                  return;
                }
              }

              // Clicking bare board margin outside intersections clears selection silently
              onSquareClick(selectedCoord);
            }}
          >
            <defs>
              {/* Soft diffused contact shadow projected on wood underneath lifted/moving pieces */}
              <radialGradient id={liftShadowGradId} cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#1B130B" stopOpacity="0.88" />
                <stop offset="56%" stopColor="#20160D" stopOpacity="0.54" />
                <stop offset="82%" stopColor="#261A10" stopOpacity="0.18" />
                <stop offset="100%" stopColor="#261A10" stopOpacity="0" />
              </radialGradient>

              {/* Warm, restrained antique-gold landing wash synced with matte timber board */}
              <radialGradient id={landingGlowGradId} cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#E4BE6D" stopOpacity="0.34" />
                <stop offset="58%" stopColor="#C99A43" stopOpacity="0.2" />
                <stop offset="88%" stopColor="#B88738" stopOpacity="0.06" />
                <stop offset="100%" stopColor="#B88738" stopOpacity="0" />
              </radialGradient>
            </defs>

            {/* Delicate matte organic timber grain texture synced with piece wood */}
            <g stroke="#5E4227" strokeOpacity="0.05" fill="none" strokeWidth="1.25">
              {WOOD_GRAIN_Y.map((y, idx) => (
                <path
                  key={y}
                  d={`M 0 ${y} Q ${VIEW_W * 0.33} ${y + (idx % 2 === 0 ? 4.5 : -3.5)}, ${VIEW_W * 0.68} ${y + (idx % 2 === 0 ? -2.5 : 3.5)} T ${VIEW_W} ${y}`}
                />
              ))}
            </g>
            <g stroke="#F2E5C5" strokeOpacity="0.09" fill="none" strokeWidth="1">
              {[68, 178, 304, 434, 566].map((y) => (
                <path
                  key={`light-${y}`}
                  d={`M 0 ${y} Q ${VIEW_W * 0.45} ${y - 3}, ${VIEW_W} ${y + 2}`}
                />
              ))}
            </g>

            {/* Traditional understated double outer frame */}
            <rect
              x={MARGIN - 9}
              y={MARGIN - 9}
              width={GRID_W + 18}
              height={GRID_H + 18}
              rx="1.5"
              fill="none"
              stroke={LINE_COLOR}
              strokeWidth="2.1"
              strokeOpacity="0.88"
            />
            <rect
              x={MARGIN}
              y={MARGIN}
              width={GRID_W}
              height={GRID_H}
              fill="none"
              stroke={LINE_COLOR}
              strokeWidth="1.3"
              strokeOpacity="0.88"
            />

            {/* 10 horizontal ranks (rows 0..9) */}
            {Array.from({ length: ROWS }, (_, row) => (
              <line
                key={`h-${row}`}
                x1={xOf(0)}
                y1={yOf(row)}
                x2={xOf(COLS - 1)}
                y2={yOf(row)}
                stroke={LINE_COLOR}
                strokeWidth={row === 0 || row === ROWS - 1 ? 1.45 : 1.15}
                strokeOpacity="0.86"
              />
            ))}

            {/* 9 vertical files (inner files 1..7 split cleanly across the river) */}
            {Array.from({ length: COLS }, (_, col) => {
              const x = xOf(col);
              if (col === 0 || col === COLS - 1) {
                return (
                  <line
                    key={`v-outer-${col}`}
                    x1={x}
                    y1={yOf(0)}
                    x2={x}
                    y2={yOf(ROWS - 1)}
                    stroke={LINE_COLOR}
                    strokeWidth="1.45"
                    strokeOpacity="0.86"
                  />
                );
              }
              return (
                <g key={`v-inner-${col}`} stroke={LINE_COLOR} strokeWidth="1.15" strokeOpacity="0.86">
                  <line x1={x} y1={yOf(0)} x2={x} y2={yOf(4)} />
                  <line x1={x} y1={yOf(5)} x2={x} y2={yOf(9)} />
                </g>
              );
            })}

            {/* Black Palace diagonals */}
            <g stroke={LINE_COLOR} strokeWidth="1.1" strokeOpacity="0.72">
              <line x1={xOf(3)} y1={yOf(0)} x2={xOf(5)} y2={yOf(2)} />
              <line x1={xOf(5)} y1={yOf(0)} x2={xOf(3)} y2={yOf(2)} />
            </g>

            {/* Red Palace diagonals */}
            <g stroke={LINE_COLOR} strokeWidth="1.1" strokeOpacity="0.72">
              <line x1={xOf(3)} y1={yOf(7)} x2={xOf(5)} y2={yOf(9)} />
              <line x1={xOf(5)} y1={yOf(7)} x2={xOf(3)} y2={yOf(9)} />
            </g>

            {/* Soft recessed river calligraphy (楚河 / 漢界) */}
            <text
              x={xOf(2)}
              y={MARGIN + 4.5 * CELL + 1.5}
              textAnchor="middle"
              dominantBaseline="central"
              fill={LINE_COLOR}
              opacity="0.46"
              fontSize="27"
              fontWeight="700"
              letterSpacing="12"
              style={{ fontFamily: 'var(--font-xiangqi)' }}
            >
              楚河
            </text>
            <text
              x={xOf(6)}
              y={MARGIN + 4.5 * CELL + 1.5}
              textAnchor="middle"
              dominantBaseline="central"
              fill={LINE_COLOR}
              opacity="0.46"
              fontSize="27"
              fontWeight="700"
              letterSpacing="12"
              style={{ fontFamily: 'var(--font-xiangqi)' }}
            >
              漢界
            </text>

            {/* Traditional star markers */}
            {STAR_POINTS.map((point) => (
              <StarMarker
                key={`star-${point.row}-${point.col}`}
                row={point.row}
                col={point.col}
                left={point.left}
                right={point.right}
              />
            ))}

            {/* Subtle file numbers cleanly outside outer 75% pieces */}
            {Array.from({ length: COLS }, (_, col) => (
              <g key={`coord-${col}`} fill={LINE_COLOR} opacity="0.58" fontSize="11.5" fontWeight="600">
                <text x={xOf(col)} y={MARGIN - 34} textAnchor="middle">
                  {col + 1}
                </text>
                <text x={xOf(col)} y={VIEW_H - MARGIN + 41} textAnchor="middle">
                  {COLS - col}
                </text>
              </g>
            ))}

            {/* Persistent subtle muted-bronze corner brackets for the last-move squares */}
            {lastMove && (
              <>
                <LastMoveCorners coord={lastMove.from} isOrigin />
                <LastMoveCorners coord={lastMove.to} isOrigin={false} />
              </>
            )}

            {/* Brief subtle antique-gold highlight on the destination square as the piece lands */}
            {landingHighlight && (
              <LandingDestinationHighlight
                key={landingHighlight.key}
                coord={landingHighlight.coord}
                glowGradientId={landingGlowGradId}
              />
            )}

            {/* Empty legal move destination markers (with generous invisible click targets) */}
            {emptyLegalDestinations.map((dest) => {
              const cx = xOf(dest.col);
              const cy = yOf(dest.row);
              return (
                <g
                  key={`dest-${dest.row}-${dest.col}`}
                  className="cursor-pointer group"
                  role="button"
                  tabIndex={0}
                  aria-label={`Di chuyển tới hàng ${dest.row + 1}, cột ${dest.col + 1}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSquareClick(dest);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSquareClick(dest);
                    }
                  }}
                >
                  <circle cx={cx} cy={cy} r="24" fill="transparent" />
                  <circle
                    cx={cx}
                    cy={cy}
                    r="6.2"
                    fill="#6E4E28"
                    fillOpacity="0.62"
                    stroke="#F1E4C5"
                    strokeWidth="1.4"
                    strokeOpacity="0.72"
                    className="transition-transform duration-150 group-hover:scale-125"
                    style={{ transformOrigin: `${cx}px ${cy}px` }}
                  />
                </g>
              );
            })}

            {/* Captured pieces playing shrink & fade exit animation beneath arriving pieces */}
            {capturingPieces.map((cap) => (
              <CapturingXiangqiPiece
                key={cap.key}
                captureKey={cap.key}
                piece={cap.piece}
                cx={xOf(cap.coord.col)}
                cy={yOf(cap.coord.row)}
                size={PIECE_BOX_SIZE}
                onCaptureAnimationEnd={completeCaptureAnimation}
              />
            ))}

            {/* Active Xiangqi pieces */}
            {orderedPieces.map((piece) => {
              const isSelected = coordsEqual(selectedCoord, piece);
              const isCaptureTarget = legalKeySet.has(`${piece.row},${piece.col}`);
              const isInCheck =
                piece.role === 'GENERAL' && inCheckColor === piece.color;
              const isInteractive =
                !isGameOver &&
                (piece.color === currentPlayer || isCaptureTarget);

              return (
                <XiangqiPiece
                  key={piece.id}
                  piece={piece}
                  cx={xOf(piece.col)}
                  cy={yOf(piece.row)}
                  size={PIECE_BOX_SIZE}
                  selected={isSelected}
                  isCaptureTarget={isCaptureTarget}
                  isInCheck={isInCheck}
                  isInteractive={isInteractive}
                  shadowGradientId={liftShadowGradId}
                  activeMove={activeMoves.get(piece.id)}
                  onSelectSquare={onSquareClick}
                  onMoveAnimationEnd={completeMoveAnimation}
                />
              );
            })}
          </svg>
        </div>
      </div>
    </div>
  );
}

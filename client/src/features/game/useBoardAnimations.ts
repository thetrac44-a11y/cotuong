import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Coord, MoveRecord, Piece, PlacedPiece } from './types';

/** Total duration of Lift -> Move -> Land animation (target: 350–450ms) */
export const PIECE_MOVE_DURATION_MS = 420;
/** Duration of captured piece shrink + fade exit animation */
export const PIECE_CAPTURE_DURATION_MS = 360;
/** Total lifecycle of brief golden landing highlight (includes entry delay) */
export const LANDING_HIGHLIGHT_DURATION_MS = 1080;

export interface ActivePieceMove {
  readonly key: string;
  readonly pieceId: string;
  /** Offset from destination back to origin in SVG board units */
  readonly dx: number;
  readonly dy: number;
  /** True when the piece was already lifted in selected state before moving */
  readonly startedFromSelected: boolean;
  /** Increments only if the same piece starts a second flight mid-animation */
  readonly restartNonce: number;
}

export interface CapturingPiece {
  readonly key: string;
  readonly piece: Piece;
  readonly coord: Coord;
}

export interface LandingHighlight {
  readonly key: string;
  readonly coord: Coord;
}

interface UseBoardAnimationsOptions {
  lastMove: MoveRecord | null;
  selectedCoord: Coord | null;
  pieces: readonly PlacedPiece[];
  xOf: (col: number) => number;
  yOf: (row: number) => number;
}

function getMoveKey(move: MoveRecord | null): string | null {
  if (!move) return null;
  return `${move.moveNumber}:${move.piece.id}:${move.from.row},${move.from.col}->${move.to.row},${move.to.col}`;
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Pure UI animation controller separated from @xiangqi-social/xiangqi-engine.
 *
 * Drives piece flight (Lift -> Move -> Land), captured piece exit (shrink + fade),
 * and brief golden destination highlight directly from `lastMove` transitions,
 * so local moves and future server-pushed opponent moves animate identically.
 */
export function useBoardAnimations({
  lastMove,
  selectedCoord,
  pieces,
  xOf,
  yOf,
}: UseBoardAnimationsOptions) {
  const [activeMoves, setActiveMoves] = useState<ReadonlyMap<string, ActivePieceMove>>(
    () => new Map()
  );
  const [capturingPieces, setCapturingPieces] = useState<readonly CapturingPiece[]>([]);
  const [landingHighlight, setLandingHighlight] = useState<LandingHighlight | null>(null);

  // Deduplicates move animations across unrelated React state updates
  const lastProcessedMoveKeyRef = useRef<string | null>(getMoveKey(lastMove));
  // Tracks which piece was selected on the previous render so lift continues seamlessly from -5px
  const prevSelectedPieceIdRef = useRef<string | null>(null);

  // Timers tracked separately so rapid clicks never cancel newer animations or leak timers
  const moveTimersRef = useRef<Map<string, number>>(new Map());
  const captureTimersRef = useRef<Map<string, number>>(new Map());
  const highlightTimerRef = useRef<number | null>(null);

  const clearAllTimers = useCallback(() => {
    for (const timer of moveTimersRef.current.values()) {
      window.clearTimeout(timer);
    }
    moveTimersRef.current.clear();

    for (const timer of captureTimersRef.current.values()) {
      window.clearTimeout(timer);
    }
    captureTimersRef.current.clear();

    if (highlightTimerRef.current !== null) {
      window.clearTimeout(highlightTimerRef.current);
      highlightTimerRef.current = null;
    }
  }, []);

  useEffect(() => clearAllTimers, [clearAllTimers]);

  const completeMoveAnimation = useCallback((pieceId: string, moveKey: string) => {
    setActiveMoves((prev) => {
      const current = prev.get(pieceId);
      if (!current || current.key !== moveKey) return prev;
      const next = new Map(prev);
      next.delete(pieceId);
      return next;
    });

    const existingTimer = moveTimersRef.current.get(pieceId);
    if (existingTimer !== undefined) {
      window.clearTimeout(existingTimer);
      moveTimersRef.current.delete(pieceId);
    }
  }, []);

  const completeCaptureAnimation = useCallback((captureKey: string) => {
    setCapturingPieces((prev) =>
      prev.some((item) => item.key === captureKey)
        ? prev.filter((item) => item.key !== captureKey)
        : prev
    );

    const existingTimer = captureTimersRef.current.get(captureKey);
    if (existingTimer !== undefined) {
      window.clearTimeout(existingTimer);
      captureTimersRef.current.delete(captureKey);
    }
  }, []);

  // Run synchronously before paint so the moving piece starts at exact origin with zero 1-frame jump
  useLayoutEffect(() => {
    const moveKey = getMoveKey(lastMove);

    // Game reset (lastMove cleared): immediately wipe any in-flight animations and ghosts
    if (!lastMove || !moveKey) {
      if (lastProcessedMoveKeyRef.current !== null) {
        clearAllTimers();
        lastProcessedMoveKeyRef.current = null;
        setActiveMoves(new Map());
        setCapturingPieces([]);
        setLandingHighlight(null);
      }
    } else if (moveKey !== lastProcessedMoveKeyRef.current) {
      lastProcessedMoveKeyRef.current = moveKey;
      const reducedMotion = prefersReducedMotion();

      if (reducedMotion) {
        // Respect prefers-reduced-motion: skip flight and ghost capture animations cleanly
        clearAllTimers();
        setActiveMoves(new Map());
        setCapturingPieces([]);
        setLandingHighlight({ key: moveKey, coord: lastMove.to });
        highlightTimerRef.current = window.setTimeout(() => {
          setLandingHighlight((prev) => (prev?.key === moveKey ? null : prev));
          highlightTimerRef.current = null;
        }, 450);
      } else {
        const pieceId = lastMove.piece.id;
        const dx = xOf(lastMove.from.col) - xOf(lastMove.to.col);
        const dy = yOf(lastMove.from.row) - yOf(lastMove.to.row);
        const startedFromSelected = prevSelectedPieceIdRef.current === pieceId;

        // 1. Register physical Lift -> Move -> Land animation for this piece
        setActiveMoves((prev) => {
          const next = new Map(prev);
          // If a previously mid-flight piece just got captured, remove its stale flight
          if (lastMove.capturedPiece) {
            next.delete(lastMove.capturedPiece.id);
            const staleCapturedTimer = moveTimersRef.current.get(lastMove.capturedPiece.id);
            if (staleCapturedTimer !== undefined) {
              window.clearTimeout(staleCapturedTimer);
              moveTimersRef.current.delete(lastMove.capturedPiece.id);
            }
          }

          const existing = prev.get(pieceId);
          next.set(pieceId, {
            key: moveKey,
            pieceId,
            dx,
            dy,
            startedFromSelected,
            restartNonce: existing ? existing.restartNonce + 1 : 0,
          });
          return next;
        });

        const prevPieceTimer = moveTimersRef.current.get(pieceId);
        if (prevPieceTimer !== undefined) {
          window.clearTimeout(prevPieceTimer);
        }
        // Fallback timeout guarantees cleanup even inside hidden responsive layouts (display: none)
        const moveCleanupTimer = window.setTimeout(() => {
          completeMoveAnimation(pieceId, moveKey);
        }, PIECE_MOVE_DURATION_MS + 50);
        moveTimersRef.current.set(pieceId, moveCleanupTimer);

        // 2. Register captured piece shrink + fade animation (removed right after finishing)
        if (lastMove.capturedPiece) {
          const captureKey = `cap:${moveKey}:${lastMove.capturedPiece.id}`;
          const captured = lastMove.capturedPiece;
          const captureCoord = lastMove.to;

          setCapturingPieces((prev) => [
            ...prev.filter((item) => item.piece.id !== captured.id),
            { key: captureKey, piece: captured, coord: captureCoord },
          ]);

          const captureTimer = window.setTimeout(() => {
            completeCaptureAnimation(captureKey);
          }, PIECE_CAPTURE_DURATION_MS + 50);
          captureTimersRef.current.set(captureKey, captureTimer);
        }

        // 3. Register brief subtle golden destination highlight
        setLandingHighlight({ key: moveKey, coord: lastMove.to });
        if (highlightTimerRef.current !== null) {
          window.clearTimeout(highlightTimerRef.current);
        }
        highlightTimerRef.current = window.setTimeout(() => {
          setLandingHighlight((prev) => (prev?.key === moveKey ? null : prev));
          highlightTimerRef.current = null;
        }, LANDING_HIGHLIGHT_DURATION_MS + 40);
      }
    }

    // Update remembered selected piece ID after processing any move from this commit
    if (selectedCoord) {
      const selectedPiece = pieces.find(
        (p) => p.row === selectedCoord.row && p.col === selectedCoord.col
      );
      prevSelectedPieceIdRef.current = selectedPiece?.id ?? null;
    } else {
      prevSelectedPieceIdRef.current = null;
    }
  }, [
    clearAllTimers,
    completeCaptureAnimation,
    completeMoveAnimation,
    lastMove,
    pieces,
    selectedCoord,
    xOf,
    yOf,
  ]);

  return {
    activeMoves,
    capturingPieces,
    landingHighlight,
    completeMoveAnimation,
    completeCaptureAnimation,
  };
}

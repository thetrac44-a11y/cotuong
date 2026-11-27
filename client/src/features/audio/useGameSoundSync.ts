import { useCallback, useEffect, useRef } from 'react';
import type { GameState, PieceColor } from '../game/types';
import {
  createInitialSoundSyncTracker,
  planGameStateSounds,
  planInteractionSound,
  type BoardInteractionOutcome,
  type SoundSyncTracker,
} from './soundEventPlanner';
import { soundManager, type SoundManager } from './SoundManager';

export type { BoardInteractionOutcome } from './soundEventPlanner';

interface UseGameSoundSyncOptions {
  gameState: GameState;
  /** Local player's color perspective used to choose checkmate_win vs checkmate_lose */
  perspectiveColor?: PieceColor;
  manager?: SoundManager;
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Synchronizes Xiangqi sound effects with board animations and real engine state.
 *
 * Mounted ONCE in GameRoomPage so desktop + mobile board containers never emit duplicate sounds.
 * Works identically for both local player moves and future server-pushed opponent moves.
 */
export function useGameSoundSync({
  gameState,
  perspectiveColor = 'RED',
  manager = soundManager,
}: UseGameSoundSyncOptions) {
  const trackerRef = useRef<SoundSyncTracker>(
    createInitialSoundSyncTracker(gameState.lastMove)
  );
  const pendingTimersRef = useRef<Set<number>>(new Set());

  const clearPendingTimers = useCallback(() => {
    for (const timer of pendingTimersRef.current) {
      window.clearTimeout(timer);
    }
    pendingTimersRef.current.clear();
  }, []);

  const schedule = useCallback((delayMs: number, fn: () => void) => {
    if (delayMs <= 0) {
      fn();
      return;
    }
    const timer = window.setTimeout(() => {
      pendingTimersRef.current.delete(timer);
      fn();
    }, delayMs);
    pendingTimersRef.current.add(timer);
  }, []);

  useEffect(() => clearPendingTimers, [clearPendingTimers]);

  // Unlock & preload authentic MP3 assets on first user interaction inside the game room
  useEffect(() => {
    const unlockOnce = () => {
      manager.unlock();
    };
    window.addEventListener('pointerdown', unlockOnce, { once: true, passive: true });
    window.addEventListener('keydown', unlockOnce, { once: true, passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlockOnce);
      window.removeEventListener('keydown', unlockOnce);
    };
  }, [manager]);

  // Synchronize move, capture, check, and checkmate sounds with game state transitions
  useEffect(() => {
    const plan = planGameStateSounds(
      gameState,
      trackerRef.current,
      perspectiveColor,
      prefersReducedMotion()
    );
    trackerRef.current = plan.nextTracker;

    if (plan.shouldReset) {
      clearPendingTimers();
      manager.resetMatchSequenceTracking();
      return;
    }

    for (const action of plan.actions) {
      schedule(action.delayMs, () => {
        if (action.type === 'capture') {
          manager.playCapture(action.sequenceKey);
        } else if (action.type === 'move') {
          manager.playMove(action.sequenceKey);
        } else if (action.type === 'check') {
          manager.playCheck(action.sequenceKey);
        } else if (action.type === 'checkmate') {
          manager.playCheckmate(action.outcome, action.sequenceKey);
        }
      });
    }
  }, [
    clearPendingTimers,
    gameState,
    manager,
    perspectiveColor,
    schedule,
  ]);

  const handleInteractionOutcome = useCallback(
    (outcome: BoardInteractionOutcome) => {
      manager.unlock();
      const planned = planInteractionSound(outcome);
      if (planned === 'select') {
        manager.playSelect();
      }
      // M2.5: invalid moves intentionally trigger NO animation and NO sound
    },
    [manager]
  );

  return { handleInteractionOutcome };
}

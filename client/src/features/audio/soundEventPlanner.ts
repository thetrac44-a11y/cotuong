import type { GameState, MoveRecord, PieceColor } from '../game/types.ts';
import {
  CHECKMATE_AFTER_TOUCHDOWN_DELAY_MS,
  CHECK_AFTER_TOUCHDOWN_DELAY_MS,
  MOVE_TOUCHDOWN_SOUND_DELAY_MS,
} from './soundConfig.ts';

export type BoardInteractionOutcome =
  | 'selected'
  | 'deselected'
  | 'moved'
  | 'invalid'
  | 'ignored';

export interface SoundSyncTracker {
  lastMoveSequenceKey: string | null;
  lastCheckSequenceKey: string | null;
  lastEndKey: string | null;
}

/**
 * Pure planner for immediate board click interaction sounds.
 * Per M2.5 acceptance rules, invalid moves trigger NO animation and NO sound.
 */
export function planInteractionSound(outcome: BoardInteractionOutcome): 'select' | null {
  if (outcome === 'selected') {
    return 'select';
  }
  return null;
}

export type PlannedSoundAction =
  | { readonly type: 'move'; readonly sequenceKey: string; readonly delayMs: number }
  | { readonly type: 'capture'; readonly sequenceKey: string; readonly delayMs: number }
  | { readonly type: 'check'; readonly sequenceKey: string; readonly delayMs: number }
  | {
      readonly type: 'checkmate';
      readonly outcome: 'win' | 'lose';
      readonly sequenceKey: string;
      readonly delayMs: number;
    };

export interface SoundPlanResult {
  readonly shouldReset: boolean;
  readonly actions: readonly PlannedSoundAction[];
  readonly nextTracker: SoundSyncTracker;
}

export function getMoveSequenceKey(move: MoveRecord | null): string | null {
  if (!move) return null;
  return `${move.moveNumber}:${move.piece.id}:${move.from.row},${move.from.col}->${move.to.row},${move.to.col}`;
}

export function createInitialSoundSyncTracker(lastMove: MoveRecord | null): SoundSyncTracker {
  return {
    lastMoveSequenceKey: getMoveSequenceKey(lastMove),
    lastCheckSequenceKey: null,
    lastEndKey: null,
  };
}

/**
 * Pure, engine-driven sound planner for local and remote opponent moves.
 *
 * Rules enforced:
 * - Each unique valid move triggers at most ONE movement sound (`capture` takes strict priority over `move`).
 * - `check` triggers ONLY when a NEW valid move puts the game into `status === 'CHECK'`.
 * - Re-renders or repeated check states with the same move sequence ID produce ZERO duplicate sounds.
 * - `checkmate` fires a dedicated game-ending sound and NEVER plays `check` simultaneously.
 */
export function planGameStateSounds(
  gameState: Pick<GameState, 'lastMove' | 'status' | 'winner'>,
  tracker: SoundSyncTracker,
  perspectiveColor: PieceColor,
  reducedMotion: boolean
): SoundPlanResult {
  const move = gameState.lastMove;
  const sequenceKey = getMoveSequenceKey(move);
  const touchdownDelay = reducedMotion ? 0 : MOVE_TOUCHDOWN_SOUND_DELAY_MS;

  // Fresh match reset
  if (!move || !sequenceKey) {
    if (gameState.status === 'PLAYING') {
      const hadHistory =
        tracker.lastMoveSequenceKey !== null ||
        tracker.lastCheckSequenceKey !== null ||
        tracker.lastEndKey !== null;
      return {
        shouldReset: hadHistory,
        actions: [],
        nextTracker: {
          lastMoveSequenceKey: null,
          lastCheckSequenceKey: null,
          lastEndKey: null,
        },
      };
    }
  }

  const actions: PlannedSoundAction[] = [];
  let nextMoveSequenceKey = tracker.lastMoveSequenceKey;
  let nextCheckSequenceKey = tracker.lastCheckSequenceKey;
  let nextEndKey = tracker.lastEndKey;

  const isNewValidMove = Boolean(
    move && sequenceKey && sequenceKey !== tracker.lastMoveSequenceKey
  );

  // 1. Movement / Capture (strictly 1 sound per unique valid move)
  if (isNewValidMove && move && sequenceKey) {
    nextMoveSequenceKey = sequenceKey;
    if (move.capturedPiece !== null) {
      actions.push({ type: 'capture', sequenceKey, delayMs: touchdownDelay });
    } else {
      actions.push({ type: 'move', sequenceKey, delayMs: touchdownDelay });
    }

    // 2. Check notification ONLY when this new valid move creates a CHECK state (NEVER on CHECKMATE)
    if (
      gameState.status === 'CHECK' &&
      move.gaveCheck &&
      sequenceKey !== tracker.lastCheckSequenceKey
    ) {
      nextCheckSequenceKey = sequenceKey;
      actions.push({
        type: 'check',
        sequenceKey,
        delayMs: touchdownDelay + CHECK_AFTER_TOUCHDOWN_DELAY_MS,
      });
    }
  }

  // 3. Decisive game end (checkmate / stalemate / perpetual-check loss / resignation) — separate ending sound, never paired with check
  const isDecisiveEnd =
    (gameState.status === 'CHECKMATE' ||
      gameState.status === 'STALEMATE' ||
      gameState.status === 'PERPETUAL_CHECK_LOSS' ||
      gameState.status === 'RESIGNED') &&
    gameState.winner !== null;

  if (isDecisiveEnd) {
    const endKey = `${gameState.status}:${gameState.winner}:${sequenceKey ?? 'opening'}`;
    if (endKey !== tracker.lastEndKey) {
      nextEndKey = endKey;
      const outcome: 'win' | 'lose' =
        gameState.winner === perspectiveColor ? 'win' : 'lose';
      actions.push({
        type: 'checkmate',
        outcome,
        sequenceKey: endKey,
        delayMs: isNewValidMove ? touchdownDelay + CHECKMATE_AFTER_TOUCHDOWN_DELAY_MS : 0,
      });
    }
  }

  return {
    shouldReset: false,
    actions,
    nextTracker: {
      lastMoveSequenceKey: nextMoveSequenceKey,
      lastCheckSequenceKey: nextCheckSequenceKey,
      lastEndKey: nextEndKey,
    },
  };
}

import { getOpponentColor } from './constants.ts';
import type {
  GameResultReason,
  GameStatus,
  MoveRecord,
  PieceColor,
  RepetitionWarning,
  RepetitionWarningType,
  RuleSetConfig,
} from './types.ts';

export type CycleClassification =
  | 'MUTUAL_PERPETUAL_CHECK'
  | 'UNILATERAL_PERPETUAL_CHECK'
  | 'NEUTRAL';

export interface DetectedCycle {
  /** Rotation-invariant canonical signature combining positions, turn order, move sequence, and checking flags. */
  readonly canonicalSignature: string;
  /** Number of plies in the elementary closed cycle (`endIndex - startIndex`). */
  readonly length: number;
  /** Index in `positionHistory` where this cycle traversal began. */
  readonly startIndex: number;
  /** Index in `positionHistory` where this cycle traversal closed. */
  readonly endIndex: number;
  /** Normalized WXF position keys (`<board> <w|b>`) visited along this traversal (excluding closing anchor). */
  readonly positions: readonly string[];
  /** Ordered move records forming this closed cycle traversal. */
  readonly moves: readonly MoveRecord[];
  /** True iff Red made >= 1 move in the cycle and EVERY Red move in the cycle gave check. */
  readonly redContinuousCheck: boolean;
  /** True iff Black made >= 1 move in the cycle and EVERY Black move in the cycle gave check. */
  readonly blackContinuousCheck: boolean;
  readonly classification: CycleClassification;
  /** Set only for `UNILATERAL_PERPETUAL_CHECK`; null for mutual perpetual check or neutral repetition. */
  readonly offendingColor: PieceColor | null;
}

export interface RepetitionTerminalOutcome {
  readonly status: Extract<GameStatus, 'DRAW' | 'PERPETUAL_CHECK_LOSS'>;
  readonly resultReason: Extract<
    GameResultReason,
    'DRAW_MUTUAL_REPETITION' | 'PERPETUAL_CHECK_LOSS' | 'DRAW_REPETITION'
  >;
  readonly winner: PieceColor | null;
  readonly offendingColor: PieceColor | null;
}

export interface RepetitionEvaluation {
  readonly cycle: DetectedCycle | null;
  /** Occurrence count of the detected exact canonical cycle (0 if no cycle closed on this ply). */
  readonly occurrenceCount: number;
  /** True when this ply completed a new non-overlapping traversal of `cycle.canonicalSignature`. */
  readonly isNewOccurrence: boolean;
  /** Active warning (newly issued or preserved for the same occurrence); null if broken or terminal. */
  readonly warning: RepetitionWarning | null;
  /** True only when a fresh warning was newly triggered on this ply (prevents duplicate emissions). */
  readonly warningEmitted: boolean;
  readonly terminalOutcome: RepetitionTerminalOutcome | null;
  readonly nextCycleCounts: Readonly<Record<string, number>>;
  readonly nextCycleLastCountedPly: Readonly<Record<string, number>>;
}

export interface EvaluateRepetitionParams {
  /** Position counts BEFORE the latest move (used for O(1) skip when position is brand new). */
  readonly previousPositionCounts: Readonly<Record<string, number>>;
  /** Position history INCLUDING the latest position (`positionHistory.length === moveHistory.length + 1`). */
  readonly positionHistory: readonly string[];
  /** Move history INCLUDING the latest move. */
  readonly moveHistory: readonly MoveRecord[];
  readonly cycleCounts: Readonly<Record<string, number>>;
  readonly cycleLastCountedPly: Readonly<Record<string, number>>;
  readonly previousWarning: RepetitionWarning | null;
  readonly ruleset: RuleSetConfig;
}

/**
 * Encodes one directed transition of a cycle without using persistent piece IDs.
 * Captures all 4 AR-1 exact-cycle dimensions:
 * 1. Normalized canonical WXF board placement (`positionKey` part 1)
 * 2. Side-to-move (`positionKey` part 2: `w`/`b`)
 * 3. Move sequence (`from -> to` + moving piece color & role)
 * 4. Checking behavior (`gaveCheck`: `1` or `0`)
 */
export function buildCycleStepToken(positionKey: string, move: MoveRecord): string {
  return `${positionKey}@${move.from.row},${move.from.col}->${move.to.row},${move.to.col}:${move.piece.color}:${move.piece.role}:${move.gaveCheck ? '1' : '0'}`;
}

/**
 * Produces a rotation-invariant canonical signature for a closed cycle of transition steps.
 *
 * By selecting the lexicographically minimal cyclic rotation of `stepTokens`, the exact same
 * repeating cycle yields the exact same signature regardless of which starting point in the loop
 * it was discovered from (e.g. `A->B->C->D->A` and `B->C->D->A->B` produce identical signatures),
 * while preserving exact move order, side-to-move order, positions, and checking behavior.
 */
export function canonicalizeCycleSignature(stepTokens: readonly string[]): string {
  const len = stepTokens.length;
  if (len === 0) return '';
  if (len === 1) return stepTokens[0] ?? '';

  // Find minimal starting token first so typical cycles (distinct steps) run in O(L)
  let minToken = stepTokens[0] ?? '';
  for (let i = 1; i < len; i += 1) {
    const token = stepTokens[i] ?? '';
    if (token < minToken) {
      minToken = token;
    }
  }

  let bestStart = -1;
  for (let start = 0; start < len; start += 1) {
    if ((stepTokens[start] ?? '') !== minToken) continue;
    if (bestStart === -1) {
      bestStart = start;
      continue;
    }

    // Compare rotation starting at `start` against `bestStart` lexicographically
    for (let offset = 1; offset < len; offset += 1) {
      const a = stepTokens[(start + offset) % len] ?? '';
      const b = stepTokens[(bestStart + offset) % len] ?? '';
      if (a !== b) {
        if (a < b) {
          bestStart = start;
        }
        break;
      }
    }
  }

  const normalizedStart = bestStart === -1 ? 0 : bestStart;
  const rotated: string[] = new Array<string>(len);
  for (let offset = 0; offset < len; offset += 1) {
    rotated[offset] = stepTokens[(normalizedStart + offset) % len] ?? '';
  }
  return rotated.join('|');
}

/**
 * Scans backwards from the latest position to detect whether the just-played move closes
 * an elementary repeated Xiangqi cycle within the current no-capture segment.
 *
 * Returns `null` if the latest position has not appeared since the last capture.
 */
export function detectClosedCycle(
  positionHistory: readonly string[],
  moveHistory: readonly MoveRecord[]
): DetectedCycle | null {
  const endIndex = positionHistory.length - 1;
  if (endIndex < 2 || moveHistory.length !== endIndex) {
    return null;
  }

  const targetKey = positionHistory[endIndex];
  if (!targetKey) return null;

  // A position before a capture can never match a position after that capture
  let startIndex = -1;
  for (let i = endIndex - 1; i >= 0; i -= 1) {
    if (moveHistory[i]?.capturedPiece !== null) {
      break;
    }
    if (positionHistory[i] === targetKey) {
      startIndex = i;
      break;
    }
  }

  if (startIndex === -1) {
    return null;
  }

  const length = endIndex - startIndex;
  if (length < 2) {
    return null;
  }

  const positions: string[] = new Array<string>(length);
  const moves: MoveRecord[] = new Array<MoveRecord>(length);
  const stepTokens: string[] = new Array<string>(length);

  let redCount = 0;
  let redAllCheck = true;
  let blackCount = 0;
  let blackAllCheck = true;

  for (let offset = 0; offset < length; offset += 1) {
    const idx = startIndex + offset;
    const posKey = positionHistory[idx]!;
    const move = moveHistory[idx]!;

    positions[offset] = posKey;
    moves[offset] = move;
    stepTokens[offset] = buildCycleStepToken(posKey, move);

    if (move.piece.color === 'RED') {
      redCount += 1;
      if (!move.gaveCheck) redAllCheck = false;
    } else {
      blackCount += 1;
      if (!move.gaveCheck) blackAllCheck = false;
    }
  }

  const redContinuousCheck = redCount > 0 && redAllCheck;
  const blackContinuousCheck = blackCount > 0 && blackAllCheck;

  let classification: CycleClassification;
  let offendingColor: PieceColor | null = null;
  if (redContinuousCheck && blackContinuousCheck) {
    // AR-2: Mutual perpetual check is always classified before unilateral perpetual check
    classification = 'MUTUAL_PERPETUAL_CHECK';
  } else if (redContinuousCheck) {
    classification = 'UNILATERAL_PERPETUAL_CHECK';
    offendingColor = 'RED';
  } else if (blackContinuousCheck) {
    classification = 'UNILATERAL_PERPETUAL_CHECK';
    offendingColor = 'BLACK';
  } else {
    classification = 'NEUTRAL';
  }

  return {
    canonicalSignature: canonicalizeCycleSignature(stepTokens),
    length,
    startIndex,
    endIndex,
    positions,
    moves,
    redContinuousCheck,
    blackContinuousCheck,
    classification,
    offendingColor,
  };
}

/**
 * Evaluates exact-cycle repetition, perpetual check (`D1`, `AR-1`, `AR-3`),
 * mutual perpetual check (`AR-2`), and neutral repetition (`D2`) after an accepted move.
 *
 * Exact cycle occurrence progression (AR-1 Interpretation 1):
 * - 1st occurrence: initial anchor position (no cycle closed yet)
 * - 2nd occurrence: first completed traversal of the cycle (quiet, no warning)
 * - 3rd occurrence: second completed traversal -> warning (preserved across rotated plies of this occurrence)
 * - 4th occurrence: third completed traversal -> terminal outcome:
 *   1. `DRAW_MUTUAL_REPETITION` (evaluated BEFORE unilateral loss)
 *   2. `PERPETUAL_CHECK_LOSS`
 *   3. `DRAW_REPETITION`
 *
 * Non-overlapping traversal tracking (`cycle.startIndex >= lastCountedPly`) ensures that
 * rotated discoveries of the same occurrence (`B->C->D->A->B` right after `A->B->C->D->A`)
 * never over-count occurrences or emit duplicate warnings, while re-entering the same cycle
 * from a different starting point later IS accurately recognized via the canonical signature.
 */
export function evaluateRepetition(params: EvaluateRepetitionParams): RepetitionEvaluation {
  const {
    previousPositionCounts,
    positionHistory,
    moveHistory,
    cycleCounts,
    cycleLastCountedPly,
    previousWarning,
    ruleset,
  } = params;

  const endIndex = positionHistory.length - 1;
  const latestPositionKey = positionHistory[endIndex] ?? '';

  // O(1) fast path: brand-new board position cannot close any cycle
  if (!latestPositionKey || (previousPositionCounts[latestPositionKey] ?? 0) === 0) {
    return {
      cycle: null,
      occurrenceCount: 0,
      isNewOccurrence: false,
      warning: null,
      warningEmitted: false,
      terminalOutcome: null,
      nextCycleCounts: cycleCounts,
      nextCycleLastCountedPly: cycleLastCountedPly,
    };
  }

  const cycle = detectClosedCycle(positionHistory, moveHistory);
  if (!cycle) {
    return {
      cycle: null,
      occurrenceCount: 0,
      isNewOccurrence: false,
      warning: null,
      warningEmitted: false,
      terminalOutcome: null,
      nextCycleCounts: cycleCounts,
      nextCycleLastCountedPly: cycleLastCountedPly,
    };
  }

  const sig = cycle.canonicalSignature;
  const existingCount = cycleCounts[sig];
  const existingLastPly = cycleLastCountedPly[sig];

  let occurrenceCount: number;
  let isNewOccurrence: boolean;
  let nextCycleCounts = cycleCounts;
  let nextCycleLastCountedPly = cycleLastCountedPly;

  if (existingCount === undefined || existingLastPly === undefined) {
    // First completed repeat of this exact canonical cycle = 2nd occurrence
    occurrenceCount = 2;
    isNewOccurrence = true;
    nextCycleCounts = { ...cycleCounts, [sig]: occurrenceCount };
    nextCycleLastCountedPly = { ...cycleLastCountedPly, [sig]: cycle.endIndex };
  } else if (cycle.startIndex >= existingLastPly) {
    // Completed a brand-new, non-overlapping traversal of this exact canonical cycle
    occurrenceCount = existingCount + 1;
    isNewOccurrence = true;
    nextCycleCounts = { ...cycleCounts, [sig]: occurrenceCount };
    nextCycleLastCountedPly = { ...cycleLastCountedPly, [sig]: cycle.endIndex };
  } else {
    // Rotated ply within the already-counted occurrence -> do NOT double-count
    occurrenceCount = existingCount;
    isNewOccurrence = false;
  }

  const warnThreshold =
    cycle.classification === 'NEUTRAL' ? ruleset.neutralRepetitionWarnCount : 3;
  const endThreshold =
    cycle.classification === 'NEUTRAL' ? ruleset.neutralRepetitionDrawCount : 4;

  // 4th occurrence (or configured neutral draw threshold): resolve terminal outcome
  // Priority inside repetition tier: MUTUAL_PERPETUAL_CHECK > UNILATERAL_PERPETUAL_CHECK > NEUTRAL
  if (occurrenceCount >= endThreshold) {
    if (cycle.classification === 'MUTUAL_PERPETUAL_CHECK') {
      return {
        cycle,
        occurrenceCount,
        isNewOccurrence,
        warning: null,
        warningEmitted: false,
        terminalOutcome: {
          status: 'DRAW',
          resultReason: 'DRAW_MUTUAL_REPETITION',
          winner: null,
          offendingColor: null,
        },
        nextCycleCounts,
        nextCycleLastCountedPly,
      };
    }

    if (cycle.classification === 'UNILATERAL_PERPETUAL_CHECK' && cycle.offendingColor) {
      return {
        cycle,
        occurrenceCount,
        isNewOccurrence,
        warning: null,
        warningEmitted: false,
        terminalOutcome: {
          status: 'PERPETUAL_CHECK_LOSS',
          resultReason: 'PERPETUAL_CHECK_LOSS',
          winner: getOpponentColor(cycle.offendingColor),
          offendingColor: cycle.offendingColor,
        },
        nextCycleCounts,
        nextCycleLastCountedPly,
      };
    }

    return {
      cycle,
      occurrenceCount,
      isNewOccurrence,
      warning: null,
      warningEmitted: false,
      terminalOutcome: {
        status: 'DRAW',
        resultReason: 'DRAW_REPETITION',
        winner: null,
        offendingColor: null,
      },
      nextCycleCounts,
      nextCycleLastCountedPly,
    };
  }

  // 3rd occurrence (or configured neutral warn threshold): issue or preserve warning
  if (occurrenceCount >= warnThreshold) {
    const warningType: RepetitionWarningType =
      cycle.classification === 'MUTUAL_PERPETUAL_CHECK'
        ? 'MUTUAL_PERPETUAL_CHECK_WARNING'
        : cycle.classification === 'UNILATERAL_PERPETUAL_CHECK'
          ? 'PERPETUAL_CHECK_WARNING'
          : 'REPETITION_DRAW_WARNING';

    // Preserve existing warning without emitting duplicates while continuing through rotated plies of the same occurrence
    const isSameActiveWarning =
      !isNewOccurrence &&
      previousWarning !== null &&
      previousWarning.type === warningType &&
      previousWarning.cycleSignature === sig &&
      previousWarning.occurrenceCount === occurrenceCount &&
      previousWarning.offendingColor === cycle.offendingColor;

    if (isSameActiveWarning) {
      return {
        cycle,
        occurrenceCount,
        isNewOccurrence: false,
        warning: previousWarning,
        warningEmitted: false,
        terminalOutcome: null,
        nextCycleCounts,
        nextCycleLastCountedPly,
      };
    }

    return {
      cycle,
      occurrenceCount,
      isNewOccurrence,
      warning: {
        type: warningType,
        offendingColor: cycle.offendingColor,
        cycleSignature: sig,
        positionKey: latestPositionKey,
        occurrenceCount,
      },
      warningEmitted: true,
      terminalOutcome: null,
      nextCycleCounts,
      nextCycleLastCountedPly,
    };
  }

  // 2nd occurrence: quiet, no warning
  return {
    cycle,
    occurrenceCount,
    isNewOccurrence,
    warning: null,
    warningEmitted: false,
    terminalOutcome: null,
    nextCycleCounts,
    nextCycleLastCountedPly,
  };
}

/**
 * Reconstructs `cycleCounts` and `cycleLastCountedPly` deterministically from saved
 * `positionHistory` and `moveHistory`. Used as a backward-compatible fallback when
 * restoring snapshots that omit `cycleLastCountedPly`.
 */
export function rebuildCycleTrackingFromHistory(
  positionHistory: readonly string[],
  moveHistory: readonly MoveRecord[],
  ruleset: RuleSetConfig
): {
  readonly cycleCounts: Record<string, number>;
  readonly cycleLastCountedPly: Record<string, number>;
} {
  if (positionHistory.length !== moveHistory.length + 1 || moveHistory.length === 0) {
    return { cycleCounts: {}, cycleLastCountedPly: {} };
  }

  const runningPositions: string[] = [positionHistory[0]!];
  const runningPositionCounts: Record<string, number> = { [positionHistory[0]!]: 1 };
  const runningMoves: MoveRecord[] = [];
  let cycleCounts: Readonly<Record<string, number>> = {};
  let cycleLastCountedPly: Readonly<Record<string, number>> = {};
  let previousWarning: RepetitionWarning | null = null;

  for (let i = 0; i < moveHistory.length; i += 1) {
    const move = moveHistory[i]!;
    const nextPos = positionHistory[i + 1]!;

    runningMoves.push(move);
    runningPositions.push(nextPos);

    const evalRes = evaluateRepetition({
      previousPositionCounts: runningPositionCounts,
      positionHistory: runningPositions,
      moveHistory: runningMoves,
      cycleCounts,
      cycleLastCountedPly,
      previousWarning,
      ruleset,
    });

    runningPositionCounts[nextPos] = (runningPositionCounts[nextPos] ?? 0) + 1;
    cycleCounts = evalRes.nextCycleCounts;
    cycleLastCountedPly = evalRes.nextCycleLastCountedPly;
    previousWarning = evalRes.warning;
  }

  return {
    cycleCounts: { ...cycleCounts },
    cycleLastCountedPly: { ...cycleLastCountedPly },
  };
}

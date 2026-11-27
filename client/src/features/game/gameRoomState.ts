import {
  agreeDraw,
  applyMove,
  coordsEqual,
  createInitialGameState,
  getLegalMovesForSquare,
  getPieceAt,
  isGameOver,
  resignGame,
  type Coord,
  type GameState,
  type GameStatus,
  type PieceColor,
  type RepetitionWarning,
  type RepetitionWarningType,
} from '@xiangqi-social/xiangqi-engine';
import type { BoardInteractionOutcome } from '../audio/soundEventPlanner.ts';

export interface GameEndSummary {
  readonly title: string;
  readonly subtitle: string;
}

export interface RepetitionWarningNotice {
  readonly type: RepetitionWarningType;
  readonly tone: 'danger' | 'warning';
  readonly title: string;
  readonly message: string;
}

export interface LocalGameControlState {
  readonly gameState: GameState;
  readonly selectedCoord: Coord | null;
  /** Active pending draw offer initiated by RED or BLACK (null when no offer is pending). */
  readonly pendingDrawOfferBy: PieceColor | null;
  /** Color currently awaiting resignation confirmation modal (null when closed). */
  readonly pendingResignBy: PieceColor | null;
}

export type GameActionRejectionReason =
  | 'GAME_OVER'
  | 'NO_PENDING_RESIGN'
  | 'DRAW_OFFER_ALREADY_PENDING'
  | 'NO_PENDING_DRAW_OFFER'
  | 'CANNOT_ACCEPT_OWN_OFFER'
  | 'CANNOT_DECLINE_OWN_OFFER';

export type LocalActionResult =
  | { readonly ok: true; readonly state: LocalGameControlState }
  | {
      readonly ok: false;
      readonly reason: GameActionRejectionReason;
      readonly state: LocalGameControlState;
    };

/** Canonical terminal-status check shared by Header, Room UI, and Controller (includes PERPETUAL_CHECK_LOSS). */
export function isMatchFinished(status: GameStatus): boolean {
  return isGameOver(status);
}

/**
 * Formats the Vietnamese match-end summary strictly from `state.status` and `state.resultReason`.
 * Never hard-codes draw agreement wording for automatic draws or resign wording for perpetual-check losses.
 */
export function getGameEndSummary(
  state: Pick<GameState, 'status' | 'winner' | 'resultReason'>
): GameEndSummary | null {
  if (!isMatchFinished(state.status)) return null;

  if (state.status === 'DRAW') {
    switch (state.resultReason) {
      case 'DRAW_MUTUAL_REPETITION':
        return {
          title: 'Hòa cờ',
          subtitle: 'Hòa do song phương chiếu dai',
        };
      case 'DRAW_REPETITION':
        return {
          title: 'Hòa cờ',
          subtitle: 'Hòa do lặp thế 4 lần',
        };
      case 'DRAW_MOVE_LIMIT':
        return {
          title: 'Hòa cờ',
          subtitle: 'Hòa do giới hạn 100 nửa nước không ăn quân',
        };
      case 'DRAW_AGREED':
      default:
        return {
          title: 'Hòa cờ',
          subtitle: 'Hai bên đã thỏa thuận hòa',
        };
    }
  }

  const winnerName = state.winner === 'RED' ? 'Đỏ thắng' : 'Đen thắng';

  if (state.resultReason === 'CHECKMATE' || state.status === 'CHECKMATE') {
    return { title: winnerName, subtitle: 'Chiếu bí' };
  }
  if (state.resultReason === 'STALEMATE' || state.status === 'STALEMATE') {
    return { title: winnerName, subtitle: 'Hết nước đi hợp lệ' };
  }
  if (
    state.resultReason === 'PERPETUAL_CHECK_LOSS' ||
    state.status === 'PERPETUAL_CHECK_LOSS'
  ) {
    return { title: winnerName, subtitle: 'Chiếu dai (xử thua theo luật)' };
  }
  return { title: winnerName, subtitle: 'Đối thủ đầu hàng' };
}

/**
 * Maps `gameState.repetitionWarning` from the Xiangqi engine into a concise Vietnamese UI notice
 * without inventing new thresholds or altering engine rule logic.
 */
export function getRepetitionWarningNotice(
  warning: RepetitionWarning | null
): RepetitionWarningNotice | null {
  if (!warning) return null;

  switch (warning.type) {
    case 'PERPETUAL_CHECK_WARNING': {
      const sideLabel =
        warning.offendingColor === 'RED'
          ? 'Quân Đỏ'
          : warning.offendingColor === 'BLACK'
            ? 'Quân Đen'
            : 'Bên đang chiếu';
      return {
        type: warning.type,
        tone: 'danger',
        title: 'Cảnh báo chiếu dai',
        message: `${sideLabel} đang chiếu liên tục (lần ${warning.occurrenceCount}/4) — cần đổi nước đi nếu không sẽ bị xử thua.`,
      };
    }
    case 'MUTUAL_PERPETUAL_CHECK_WARNING':
      return {
        type: warning.type,
        tone: 'warning',
        title: 'Cảnh báo song phương chiếu dai',
        message: `Hai bên đang chiếu dai lẫn nhau (lần ${warning.occurrenceCount}/4) — lặp lần 4 sẽ xử hòa.`,
      };
    case 'REPETITION_DRAW_WARNING':
      return {
        type: warning.type,
        tone: 'warning',
        title: 'Cảnh báo lặp thế',
        message: `Thế cờ đã lặp lại lần ${warning.occurrenceCount}/4 — lặp lần 4 sẽ xử hòa.`,
      };
  }
}

export function createInitialLocalGameControlState(
  initialGameState: GameState = createInitialGameState()
): LocalGameControlState {
  return {
    gameState: initialGameState,
    selectedCoord: null,
    pendingDrawOfferBy: null,
    pendingResignBy: null,
  };
}

/**
 * Pure local board square interaction reducer wrapping `@xiangqi-social/xiangqi-engine`.
 * - Never mutates `ctrl` or `ctrl.gameState`.
 * - Clears any stale pending draw offer or resign dialog when a valid move advances the game.
 * - Rejects all moves after the game has finished.
 */
export function handleSquareSelection(
  ctrl: LocalGameControlState,
  coord: Coord
): { readonly state: LocalGameControlState; readonly outcome: BoardInteractionOutcome } {
  const { gameState, selectedCoord } = ctrl;
  if (isMatchFinished(gameState.status)) {
    return { state: ctrl, outcome: 'ignored' };
  }

  const clickedPiece = getPieceAt(gameState.board, coord.row, coord.col);

  if (selectedCoord) {
    if (coordsEqual(selectedCoord, coord)) {
      return {
        state: { ...ctrl, selectedCoord: null },
        outcome: 'deselected',
      };
    }

    const legalMoves = getLegalMovesForSquare(gameState.board, selectedCoord);
    const isLegalDestination = legalMoves.some((m) => coordsEqual(m, coord));
    if (isLegalDestination) {
      const result = applyMove(gameState, selectedCoord, coord);
      if (result.ok) {
        return {
          state: {
            gameState: result.state,
            selectedCoord: null,
            pendingDrawOfferBy: null,
            pendingResignBy: null,
          },
          outcome: 'moved',
        };
      }
      return { state: ctrl, outcome: 'invalid' };
    }

    if (clickedPiece && clickedPiece.color === gameState.currentPlayer) {
      return {
        state: { ...ctrl, selectedCoord: coord },
        outcome: 'selected',
      };
    }

    return {
      state: { ...ctrl, selectedCoord: null },
      outcome: 'invalid',
    };
  }

  if (clickedPiece && clickedPiece.color === gameState.currentPlayer) {
    return {
      state: { ...ctrl, selectedCoord: coord },
      outcome: 'selected',
    };
  }

  if (clickedPiece && clickedPiece.color !== gameState.currentPlayer) {
    return { state: ctrl, outcome: 'invalid' };
  }

  return { state: ctrl, outcome: 'ignored' };
}

/** Opens resignation confirmation without changing GameState. */
export function openResignConfirmation(
  ctrl: LocalGameControlState,
  resigningColor: PieceColor = ctrl.gameState.currentPlayer
): LocalActionResult {
  if (isMatchFinished(ctrl.gameState.status)) {
    return { ok: false, reason: 'GAME_OVER', state: ctrl };
  }
  return {
    ok: true,
    state: {
      ...ctrl,
      pendingResignBy: resigningColor,
    },
  };
}

/** Cancels resignation confirmation without altering GameState. */
export function cancelResignConfirmation(
  ctrl: LocalGameControlState
): LocalGameControlState {
  if (ctrl.pendingResignBy === null) return ctrl;
  return {
    ...ctrl,
    pendingResignBy: null,
  };
}

/** Confirms pending resignation and transitions GameState to RESIGNED. */
export function confirmResignation(ctrl: LocalGameControlState): LocalActionResult {
  if (isMatchFinished(ctrl.gameState.status)) {
    return { ok: false, reason: 'GAME_OVER', state: ctrl };
  }
  if (ctrl.pendingResignBy === null) {
    return { ok: false, reason: 'NO_PENDING_RESIGN', state: ctrl };
  }
  return {
    ok: true,
    state: {
      gameState: resignGame(ctrl.gameState, ctrl.pendingResignBy),
      selectedCoord: null,
      pendingDrawOfferBy: null,
      pendingResignBy: null,
    },
  };
}

/** Creates a pending draw offer from `offeringColor` without altering GameState. */
export function requestDrawOffer(
  ctrl: LocalGameControlState,
  offeringColor: PieceColor = ctrl.gameState.currentPlayer
): LocalActionResult {
  if (isMatchFinished(ctrl.gameState.status)) {
    return { ok: false, reason: 'GAME_OVER', state: ctrl };
  }
  if (ctrl.pendingDrawOfferBy !== null) {
    return { ok: false, reason: 'DRAW_OFFER_ALREADY_PENDING', state: ctrl };
  }
  return {
    ok: true,
    state: {
      ...ctrl,
      pendingDrawOfferBy: offeringColor,
      pendingResignBy: null,
    },
  };
}

/**
 * Accepts a pending draw offer strictly when:
 * - game is not finished,
 * - a pending offer exists, and
 * - `acceptingColor` is the opponent (self-accept is strictly rejected).
 */
export function acceptPendingDrawOffer(
  ctrl: LocalGameControlState,
  acceptingColor: PieceColor
): LocalActionResult {
  if (isMatchFinished(ctrl.gameState.status)) {
    return { ok: false, reason: 'GAME_OVER', state: ctrl };
  }
  if (ctrl.pendingDrawOfferBy === null) {
    return { ok: false, reason: 'NO_PENDING_DRAW_OFFER', state: ctrl };
  }
  if (ctrl.pendingDrawOfferBy === acceptingColor) {
    return { ok: false, reason: 'CANNOT_ACCEPT_OWN_OFFER', state: ctrl };
  }
  return {
    ok: true,
    state: {
      gameState: agreeDraw(ctrl.gameState),
      selectedCoord: null,
      pendingDrawOfferBy: null,
      pendingResignBy: null,
    },
  };
}

/**
 * Declines a pending draw offer by the opponent, clearing pending state without modifying GameState.
 */
export function declinePendingDrawOffer(
  ctrl: LocalGameControlState,
  decliningColor: PieceColor
): LocalActionResult {
  if (isMatchFinished(ctrl.gameState.status)) {
    return { ok: false, reason: 'GAME_OVER', state: ctrl };
  }
  if (ctrl.pendingDrawOfferBy === null) {
    return { ok: false, reason: 'NO_PENDING_DRAW_OFFER', state: ctrl };
  }
  if (ctrl.pendingDrawOfferBy === decliningColor) {
    return { ok: false, reason: 'CANNOT_DECLINE_OWN_OFFER', state: ctrl };
  }
  return {
    ok: true,
    state: {
      ...ctrl,
      pendingDrawOfferBy: null,
    },
  };
}

/** Resets all local match state: 32 pieces, Red to move, cleared selection, draw offer, and resign dialog. */
export function resetLocalGameControlState(): LocalGameControlState {
  return createInitialLocalGameControlState();
}

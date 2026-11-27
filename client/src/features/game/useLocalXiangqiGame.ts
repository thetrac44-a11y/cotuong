import { useCallback, useMemo, useState } from 'react';
import {
  getLegalMovesForSquare,
  getPieceAt,
  getPlacedPieces,
  type Coord,
  type PieceColor,
} from '@xiangqi-social/xiangqi-engine';
import type { BoardInteractionOutcome } from '../audio';
import {
  acceptPendingDrawOffer,
  cancelResignConfirmation,
  confirmResignation,
  createInitialLocalGameControlState,
  declinePendingDrawOffer,
  handleSquareSelection,
  isMatchFinished,
  openResignConfirmation,
  requestDrawOffer,
  resetLocalGameControlState,
  type LocalActionResult,
  type LocalGameControlState,
} from './gameRoomState';

/**
 * Thin React state controller wrapping the pure `@xiangqi-social/xiangqi-engine`
 * and local match action state machine (`gameRoomState.ts`).
 * Keeps all chess rule validation outside UI components.
 */
export function useLocalXiangqiGame() {
  const [controlState, setControlState] = useState<LocalGameControlState>(() =>
    createInitialLocalGameControlState()
  );

  const { gameState, selectedCoord, pendingDrawOfferBy, pendingResignBy } = controlState;

  const pieces = useMemo(() => getPlacedPieces(gameState.board), [gameState.board]);

  const legalMoves = useMemo(() => {
    if (!selectedCoord || isMatchFinished(gameState.status)) return [];
    const piece = getPieceAt(gameState.board, selectedCoord.row, selectedCoord.col);
    if (!piece || piece.color !== gameState.currentPlayer) return [];
    return getLegalMovesForSquare(gameState.board, selectedCoord);
  }, [gameState.board, gameState.currentPlayer, gameState.status, selectedCoord]);

  const selectSquare = useCallback(
    (coord: Coord): BoardInteractionOutcome => {
      const { state: next, outcome } = handleSquareSelection(controlState, coord);
      if (next !== controlState) {
        setControlState(next);
      }
      return outcome;
    },
    [controlState]
  );

  const resetGame = useCallback(() => {
    setControlState(resetLocalGameControlState());
  }, []);

  const requestResign = useCallback(
    (color?: PieceColor): LocalActionResult => {
      const result = openResignConfirmation(controlState, color);
      if (result.ok) {
        setControlState(result.state);
      }
      return result;
    },
    [controlState]
  );

  const cancelResign = useCallback(() => {
    setControlState((prev) => cancelResignConfirmation(prev));
  }, []);

  const confirmResign = useCallback((): LocalActionResult => {
    const result = confirmResignation(controlState);
    if (result.ok) {
      setControlState(result.state);
    }
    return result;
  }, [controlState]);

  const offerDraw = useCallback(
    (color?: PieceColor): LocalActionResult => {
      const result = requestDrawOffer(controlState, color);
      if (result.ok) {
        setControlState(result.state);
      }
      return result;
    },
    [controlState]
  );

  const acceptDraw = useCallback(
    (acceptingColor: PieceColor): LocalActionResult => {
      const result = acceptPendingDrawOffer(controlState, acceptingColor);
      if (result.ok) {
        setControlState(result.state);
      }
      return result;
    },
    [controlState]
  );

  const declineDraw = useCallback(
    (decliningColor: PieceColor): LocalActionResult => {
      const result = declinePendingDrawOffer(controlState, decliningColor);
      if (result.ok) {
        setControlState(result.state);
      }
      return result;
    },
    [controlState]
  );

  return {
    gameState,
    pieces,
    selectedCoord,
    legalMoves,
    pendingDrawOfferBy,
    pendingResignBy,
    selectSquare,
    resetGame,
    requestResign,
    cancelResign,
    confirmResign,
    offerDraw,
    acceptDraw,
    declineDraw,
  };
}

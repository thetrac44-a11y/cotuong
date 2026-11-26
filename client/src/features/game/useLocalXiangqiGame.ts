import { useCallback, useMemo, useState } from 'react';
import {
  agreeDraw,
  applyMove,
  coordsEqual,
  createInitialGameState,
  getLegalMovesForSquare,
  getPieceAt,
  getPlacedPieces,
  isGameOver,
  resignGame,
  type Coord,
  type GameState,
} from '@xiangqi-social/xiangqi-engine';

import type { BoardInteractionOutcome } from '../audio';

/**
 * Thin React state controller wrapping the pure @xiangqi-social/xiangqi-engine.
 * Keeps all chess rule validation outside UI components.
 */
export function useLocalXiangqiGame() {
  const [gameState, setGameState] = useState<GameState>(() => createInitialGameState());
  const [selectedCoord, setSelectedCoord] = useState<Coord | null>(null);

  const pieces = useMemo(() => getPlacedPieces(gameState.board), [gameState.board]);

  const legalMoves = useMemo(() => {
    if (!selectedCoord || isGameOver(gameState.status)) return [];
    const piece = getPieceAt(gameState.board, selectedCoord.row, selectedCoord.col);
    if (!piece || piece.color !== gameState.currentPlayer) return [];
    return getLegalMovesForSquare(gameState.board, selectedCoord);
  }, [gameState.board, gameState.currentPlayer, gameState.status, selectedCoord]);

  const selectSquare = useCallback(
    (coord: Coord): BoardInteractionOutcome => {
      if (isGameOver(gameState.status)) return 'ignored';

      const clickedPiece = getPieceAt(gameState.board, coord.row, coord.col);

      // If a piece is already selected:
      if (selectedCoord) {
        // Clicking the same piece deselects it cleanly
        if (coordsEqual(selectedCoord, coord)) {
          setSelectedCoord(null);
          return 'deselected';
        }

        // Clicking a legal destination executes the move
        const isLegalDestination = legalMoves.some((m) => coordsEqual(m, coord));
        if (isLegalDestination) {
          const result = applyMove(gameState, selectedCoord, coord);
          if (result.ok) {
            setGameState(result.state);
            setSelectedCoord(null);
            return 'moved';
          }
          return 'invalid';
        }

        // Clicking another friendly piece switches selection immediately
        if (clickedPiece && clickedPiece.color === gameState.currentPlayer) {
          setSelectedCoord(coord);
          return 'selected';
        }

        // Clicking any invalid square clears selection without moving
        setSelectedCoord(null);
        return 'invalid';
      }

      // No piece selected yet: allow selecting only current player's pieces
      if (clickedPiece && clickedPiece.color === gameState.currentPlayer) {
        setSelectedCoord(coord);
        return 'selected';
      }

      // Clicking opponent's piece out of turn reports invalid interaction
      if (clickedPiece && clickedPiece.color !== gameState.currentPlayer) {
        return 'invalid';
      }

      return 'ignored';
    },
    [gameState, legalMoves, selectedCoord]
  );

  const resetGame = useCallback(() => {
    setGameState(createInitialGameState());
    setSelectedCoord(null);
  }, []);

  const resignCurrentTurn = useCallback(() => {
    setGameState((prev) => resignGame(prev, prev.currentPlayer));
    setSelectedCoord(null);
  }, []);

  const acceptLocalDraw = useCallback(() => {
    setGameState((prev) => agreeDraw(prev));
    setSelectedCoord(null);
  }, []);

  return {
    gameState,
    pieces,
    selectedCoord,
    legalMoves,
    selectSquare,
    resetGame,
    resignCurrentTurn,
    acceptLocalDraw,
  };
}

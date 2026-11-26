import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { isGameOver } from '@xiangqi-social/xiangqi-engine';
import { FlagIcon, HandshakeIcon } from '../../components/ui/Icons';
import { CURRENT_USER, MOCK_OPPONENT } from '../../data/mockData';
import { useGameSoundSync } from '../audio';
import { GameVoiceControls } from '../voice/GameVoiceControls';
import { GameRoomHeader } from './GameRoomHeader';
import { ImmersivePlayerCard } from './ImmersivePlayerCard';
import type { Coord, GameState } from './types';
import { useLocalXiangqiGame } from './useLocalXiangqiGame';
import { XiangqiBoard } from './XiangqiBoard';

function getEndSummary(state: GameState): { title: string; subtitle: string } | null {
  if (!isGameOver(state.status)) return null;
  if (state.status === 'DRAW') {
    return { title: 'Hòa cờ', subtitle: 'Hai bên đã thỏa thuận hòa' };
  }
  const winnerName = state.winner === 'RED' ? 'Đỏ thắng' : 'Đen thắng';
  const reason =
    state.status === 'CHECKMATE'
      ? 'Chiếu bí'
      : state.status === 'STALEMATE'
        ? 'Hết nước đi hợp lệ'
        : 'Đối thủ đầu hàng';
  return { title: winnerName, subtitle: reason };
}

/**
 * Immersive Online Chinese Chess Game Room — Local 2-Player Playable Mode.
 * Preserves the exact visual design while powering the board with @xiangqi-social/xiangqi-engine.
 */
export function GameRoomPage() {
  const { roomId } = useParams<{ roomId?: string }>();
  const activeRoomCode = roomId ?? 'XQ8K4M';

  const {
    gameState,
    pieces,
    selectedCoord,
    legalMoves,
    selectSquare,
    resetGame,
    resignCurrentTurn,
    acceptLocalDraw,
  } = useLocalXiangqiGame();

  const [hideResultOverlay, setHideResultOverlay] = useState(false);

  // Mounted once at room level so desktop & mobile board containers never emit duplicate audio
  const { handleInteractionOutcome } = useGameSoundSync({
    gameState,
    perspectiveColor: 'RED',
  });

  const handleSquareClick = useCallback(
    (coord: Coord) => {
      const outcome = selectSquare(coord);
      handleInteractionOutcome(outcome);
    },
    [handleInteractionOutcome, selectSquare]
  );

  const gameEnded = isGameOver(gameState.status);
  const endSummary = getEndSummary(gameState);

  // Re-show result banner whenever a new game concludes
  useEffect(() => {
    if (gameEnded) {
      setHideResultOverlay(false);
    }
  }, [gameEnded]);

  const handleReset = () => {
    setHideResultOverlay(false);
    resetGame();
  };

  const boardElement = (
    <XiangqiBoard
      pieces={pieces}
      currentPlayer={gameState.currentPlayer}
      selectedCoord={selectedCoord}
      legalMoves={legalMoves}
      lastMove={gameState.lastMove}
      inCheckColor={gameState.inCheckColor}
      isGameOver={gameEnded}
      onSquareClick={handleSquareClick}
    />
  );

  return (
    <div className="relative flex flex-col gap-2 lg:flex-1 lg:min-h-0 lg:overflow-hidden">
      {/* Minimal top HUD */}
      <GameRoomHeader
        roomCode={activeRoomCode}
        currentPlayer={gameState.currentPlayer}
        status={gameState.status}
        onResetGame={handleReset}
      />

      {/* DESKTOP (>= 1024px): Immersive 3-zone horizontal arena — LEFT PLAYER | LARGE BOARD | RIGHT PLAYER */}
      <div className="hidden lg:grid lg:grid-cols-[190px_minmax(0,1fr)_190px] xl:grid-cols-[230px_minmax(0,1fr)_230px] 2xl:grid-cols-[260px_minmax(0,1fr)_260px] gap-4 xl:gap-6 items-center flex-1 min-h-0">
        {/* LEFT FLANK: Black Player */}
        <div className="flex flex-col items-center justify-center h-full min-h-0">
          <ImmersivePlayerCard
            player={MOCK_OPPONENT}
            avatarSrc="/assets/avatar-black.jpg"
            color="BLACK"
            clockText="09:42"
            isActiveTurn={!gameEnded && gameState.currentPlayer === 'BLACK'}
            layout="flank"
          />
        </div>

        {/* CENTER HERO: Playable 9x10 Wooden Xiangqi Board */}
        <div className="w-full h-full min-h-0 min-w-0 flex items-center justify-center [container-type:size]">
          {boardElement}
        </div>

        {/* RIGHT FLANK: Red Player + Compact Voice & Match Controls */}
        <div className="flex flex-col items-center justify-between h-full min-h-0 py-4 xl:py-8">
          <div className="flex-1 flex items-center justify-center">
            <ImmersivePlayerCard
              player={CURRENT_USER}
              avatarSrc="/assets/avatar-red.jpg"
              color="RED"
              clockText="09:55"
              isActiveTurn={!gameEnded && gameState.currentPlayer === 'RED'}
              layout="flank"
            />
          </div>

          <div className="w-full flex flex-col items-center gap-3 shrink-0 pt-3 border-t border-[#A67C3D]/20">
            <GameVoiceControls layout="compact" />

            <div className="grid grid-cols-2 gap-1.5 w-full max-w-[200px]">
              <button
                type="button"
                disabled={gameEnded}
                onClick={acceptLocalDraw}
                className="h-9 rounded-lg px-2 inline-flex items-center justify-center gap-1.5 text-xs font-medium bg-[#1B1815]/78 border border-[#A67C3D]/25 text-[#D5C8B8] hover:text-[#F5EFE4] hover:bg-[#28221D]/90 disabled:opacity-45 disabled:pointer-events-none transition-colors cursor-pointer whitespace-nowrap"
              >
                <HandshakeIcon className="h-3.5 w-3.5 shrink-0 text-[#C9A46B]" />
                <span>Cầu hòa</span>
              </button>
              <button
                type="button"
                disabled={gameEnded}
                onClick={resignCurrentTurn}
                className="h-9 rounded-lg px-2 inline-flex items-center justify-center gap-1.5 text-xs font-medium bg-[#241715]/80 border border-[#B83A2F]/35 text-[#E59890] hover:text-[#FFD4CF] hover:bg-[#351D1A]/90 disabled:opacity-45 disabled:pointer-events-none transition-colors cursor-pointer whitespace-nowrap"
              >
                <FlagIcon className="h-3.5 w-3.5 shrink-0" />
                <span>Đầu hàng</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* TABLET & MOBILE (< 1024px): Opponent -> Large Board -> Current Player -> Voice & Match Controls */}
      <div className="lg:hidden flex flex-col items-center gap-3 pb-4">
        <ImmersivePlayerCard
          player={MOCK_OPPONENT}
          avatarSrc="/assets/avatar-black.jpg"
          color="BLACK"
          clockText="09:42"
          isActiveTurn={!gameEnded && gameState.currentPlayer === 'BLACK'}
          layout="bar"
        />

        {boardElement}

        <ImmersivePlayerCard
          player={CURRENT_USER}
          avatarSrc="/assets/avatar-red.jpg"
          color="RED"
          clockText="09:55"
          isActiveTurn={!gameEnded && gameState.currentPlayer === 'RED'}
          layout="bar"
        />

        <div className="w-full max-w-[460px] md:max-w-[560px] flex flex-col items-center gap-3 pt-2 border-t border-[#A67C3D]/20">
          <GameVoiceControls layout="inline" />

          <div className="flex items-center justify-center gap-2.5">
            <button
              type="button"
              disabled={gameEnded}
              onClick={acceptLocalDraw}
              className="min-h-11 rounded-lg px-4 py-2 inline-flex items-center gap-1.5 text-xs font-medium bg-[#1B1815]/80 border border-[#A67C3D]/25 text-[#D5C8B8] hover:text-[#F5EFE4] disabled:opacity-45 disabled:pointer-events-none transition-colors cursor-pointer whitespace-nowrap"
            >
              <HandshakeIcon className="h-4 w-4 shrink-0 text-[#C9A46B]" />
              <span>Đề nghị hòa</span>
            </button>

            <button
              type="button"
              disabled={gameEnded}
              onClick={resignCurrentTurn}
              className="min-h-11 rounded-lg px-4 py-2 inline-flex items-center gap-1.5 text-xs font-medium bg-[#241715]/82 border border-[#B83A2F]/35 text-[#E59890] hover:text-[#FFD4CF] disabled:opacity-45 disabled:pointer-events-none transition-colors cursor-pointer whitespace-nowrap"
            >
              <FlagIcon className="h-4 w-4 shrink-0" />
              <span>Đầu hàng</span>
            </button>
          </div>
        </div>
      </div>

      {/* Compact, restrained end-of-game overlay */}
      {endSummary && !hideResultOverlay && (
        <div
          role="dialog"
          aria-label="Kết quả trận đấu"
          className="fixed inset-0 z-40 flex items-center justify-center bg-[#171512]/55 px-4"
        >
          <div className="w-full max-w-[300px] rounded-xl border border-[#B88745]/45 bg-[#1D1915]/96 px-6 py-5 text-center shadow-2xl space-y-4">
            <div className="space-y-1">
              <p className="text-lg font-bold text-[#F2EBDD]">{endSummary.title}</p>
              <p className="text-xs text-[#C8B9A6]">{endSummary.subtitle}</p>
            </div>
            <div className="flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={handleReset}
                className="h-9 flex-1 rounded-lg bg-[#B52A25] hover:bg-[#9D231F] text-xs font-semibold text-[#FDF8EE] transition-colors cursor-pointer"
              >
                Chơi ván mới
              </button>
              <button
                type="button"
                onClick={() => setHideResultOverlay(true)}
                className="h-9 px-3 rounded-lg border border-[#A67C3D]/35 text-xs font-medium text-[#D5C8B8] hover:text-[#F2EBDD] transition-colors cursor-pointer"
              >
                Xem bàn
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

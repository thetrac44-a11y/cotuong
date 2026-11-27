import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { getOpponentColor } from '@xiangqi-social/xiangqi-engine';
import { AlertIcon, CheckIcon, FlagIcon, HandshakeIcon } from '../../components/ui/Icons';
import { CURRENT_USER, MOCK_OPPONENT } from '../../data/mockData';
import { useGameSoundSync } from '../audio';
import { GameVoiceControls } from '../voice/GameVoiceControls';
import { GameRoomHeader } from './GameRoomHeader';
import {
  getGameEndSummary,
  getRepetitionWarningNotice,
  isMatchFinished,
} from './gameRoomState';
import { ImmersivePlayerCard } from './ImmersivePlayerCard';
import type { Coord } from './types';
import { useLocalXiangqiGame } from './useLocalXiangqiGame';
import { XiangqiBoard } from './XiangqiBoard';

/**
 * Immersive Online Chinese Chess Game Room — Local 2-Player Playable Mode.
 * Powered strictly by @xiangqi-social/xiangqi-engine while keeping Move History hidden in UI.
 */
export function GameRoomPage() {
  const { roomId } = useParams<{ roomId?: string }>();
  const activeRoomCode = roomId ?? 'XQ8K4M';

  const {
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

  const gameEnded = isMatchFinished(gameState.status);
  const endSummary = getGameEndSummary(gameState);
  const repetitionNotice = !gameEnded
    ? getRepetitionWarningNotice(gameState.repetitionWarning)
    : null;

  const drawRespondingColor = pendingDrawOfferBy
    ? getOpponentColor(pendingDrawOfferBy)
    : null;
  const drawOffererLabel = pendingDrawOfferBy === 'RED' ? 'Quân Đỏ' : 'Quân Đen';
  const drawResponderLabel = drawRespondingColor === 'RED' ? 'Quân Đỏ' : 'Quân Đen';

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

  const renderDesktopDrawOfferCard = () => {
    if (!pendingDrawOfferBy || !drawRespondingColor || gameEnded) return null;
    return (
      <div
        role="region"
        aria-label="Đề nghị hòa đang chờ"
        className="w-full max-w-[224px] rounded-2xl border border-[#C99B52]/45 bg-[#241B14]/92 p-3 space-y-2 text-center shadow-lg shadow-black/30"
      >
        <div className="space-y-0.5">
          <p className="text-xs font-semibold text-[#F4D9A0]">Đối thủ đề nghị hòa</p>
          <p className="text-[11px] text-[#C8B9A6] leading-snug">
            {drawOffererLabel} mời hòa · Chờ {drawResponderLabel}
          </p>
        </div>
        <div className="grid grid-cols-2 gap-1.5 w-full">
          <button
            type="button"
            onClick={() => acceptDraw(drawRespondingColor)}
            className="h-9 rounded-lg px-2 inline-flex items-center justify-center gap-1 text-xs font-semibold bg-[#2D6147] hover:bg-[#367556] border border-[#4EBF89]/35 text-[#F4FAF6] transition-colors cursor-pointer whitespace-nowrap"
          >
            <CheckIcon className="h-3.5 w-3.5 shrink-0" />
            <span>Chấp nhận</span>
          </button>
          <button
            type="button"
            onClick={() => declineDraw(drawRespondingColor)}
            className="h-9 rounded-lg px-2 inline-flex items-center justify-center text-xs font-medium bg-[#1B1815]/85 hover:bg-[#28221D] border border-[#A67C3D]/30 text-[#D5C8B8] hover:text-[#F5EFE4] transition-colors cursor-pointer whitespace-nowrap"
          >
            <span>Từ chối</span>
          </button>
        </div>
      </div>
    );
  };

  const renderDesktopActionControls = () => (
    <div className="grid grid-cols-2 gap-1.5 w-full">
      <button
        type="button"
        disabled={gameEnded || pendingDrawOfferBy !== null}
        onClick={() => offerDraw()}
        className="h-9 rounded-lg px-2 inline-flex items-center justify-center gap-1.5 text-xs font-medium bg-[#1B1815]/82 border border-[#A67C3D]/25 text-[#D5C8B8] hover:text-[#F5EFE4] hover:bg-[#28221D]/90 disabled:opacity-45 disabled:pointer-events-none transition-colors cursor-pointer whitespace-nowrap"
      >
        <HandshakeIcon className="h-3.5 w-3.5 shrink-0 text-[#C9A46B]" />
        <span>{pendingDrawOfferBy ? 'Đã cầu hòa' : 'Cầu hòa'}</span>
      </button>
      <button
        type="button"
        disabled={gameEnded}
        onClick={() => requestResign()}
        className="h-9 rounded-lg px-2 inline-flex items-center justify-center gap-1.5 text-xs font-medium bg-[#241715]/82 border border-[#B83A2F]/35 text-[#E59890] hover:text-[#FFD4CF] hover:bg-[#351D1A]/90 disabled:opacity-45 disabled:pointer-events-none transition-colors cursor-pointer whitespace-nowrap"
      >
        <FlagIcon className="h-3.5 w-3.5 shrink-0" />
        <span>Đầu hàng</span>
      </button>
    </div>
  );

  const renderCompactActionControls = () => {
    if (pendingDrawOfferBy && drawRespondingColor && !gameEnded) {
      return (
        <div
          role="region"
          aria-label="Đề nghị hòa đang chờ"
          className="w-full max-w-[380px] rounded-xl border border-[#C99B52]/45 bg-[#261D15]/92 p-2.5 space-y-2 text-center"
        >
          <div className="space-y-0.5">
            <p className="text-xs font-semibold text-[#F4D9A0]">Đối thủ đề nghị hòa</p>
            <p className="text-[11px] text-[#C8B9A6] leading-snug">
              {drawOffererLabel} mời hòa · Chờ {drawResponderLabel}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2 w-full">
            <button
              type="button"
              onClick={() => acceptDraw(drawRespondingColor)}
              className="min-h-11 rounded-lg px-3 py-2 inline-flex items-center justify-center gap-1.5 text-xs font-semibold bg-[#2D6147] hover:bg-[#367556] border border-[#4EBF89]/35 text-[#F4FAF6] transition-colors cursor-pointer whitespace-nowrap"
            >
              <CheckIcon className="h-4 w-4 shrink-0" />
              <span>Chấp nhận</span>
            </button>
            <button
              type="button"
              onClick={() => declineDraw(drawRespondingColor)}
              className="min-h-11 rounded-lg px-3 py-2 inline-flex items-center justify-center text-xs font-medium bg-[#1B1815]/85 hover:bg-[#28221D] border border-[#A67C3D]/30 text-[#D5C8B8] hover:text-[#F5EFE4] transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>Từ chối</span>
            </button>
          </div>
        </div>
      );
    }

    return (
      <div className="grid grid-cols-2 gap-2 w-full max-w-[380px]">
        <button
          type="button"
          disabled={gameEnded}
          onClick={() => offerDraw()}
          className="min-h-11 rounded-lg px-3 py-2 inline-flex items-center justify-center gap-1.5 text-xs font-medium bg-[#1B1815]/82 border border-[#A67C3D]/25 text-[#D5C8B8] hover:text-[#F5EFE4] disabled:opacity-45 disabled:pointer-events-none transition-colors cursor-pointer whitespace-nowrap"
        >
          <HandshakeIcon className="h-4 w-4 shrink-0 text-[#C9A46B]" />
          <span>Đề nghị hòa</span>
        </button>

        <button
          type="button"
          disabled={gameEnded}
          onClick={() => requestResign()}
          className="min-h-11 rounded-lg px-3 py-2 inline-flex items-center justify-center gap-1.5 text-xs font-medium bg-[#241715]/82 border border-[#B83A2F]/35 text-[#E59890] hover:text-[#FFD4CF] disabled:opacity-45 disabled:pointer-events-none transition-colors cursor-pointer whitespace-nowrap"
        >
          <FlagIcon className="h-4 w-4 shrink-0" />
          <span>Đầu hàng</span>
        </button>
      </div>
    );
  };

  return (
    <div className="relative flex flex-col gap-2 flex-1">
      {/* Minimal top HUD */}
      <GameRoomHeader
        roomCode={activeRoomCode}
        currentPlayer={gameState.currentPlayer}
        status={gameState.status}
        onResetGame={handleReset}
      />

      {/* DESKTOP (>= 1024px): Balanced 3-zone horizontal arena — LEFT PLAYER | CENTERED LARGE BOARD | RIGHT PLAYER & CONTROLS */}
      <div className="hidden lg:grid lg:grid-cols-[216px_minmax(0,1fr)_216px] xl:grid-cols-[232px_minmax(0,1fr)_232px] 2xl:grid-cols-[252px_minmax(0,1fr)_252px] gap-5 xl:gap-7 items-stretch flex-1">
        {/* LEFT FLANK: Top repetition notice (zero board overlap) | Black Player on midline | Pending draw offer dock (zero layout shift) */}
        <div className="grid grid-rows-[1fr_auto_1fr] items-center justify-items-center">
          <div className="self-end pb-4 xl:pb-6 w-full flex justify-center">
            {repetitionNotice && (
              <div
                role="status"
                aria-live="polite"
                data-repetition-warning={repetitionNotice.type}
                className={[
                  'w-full max-w-[224px] rounded-xl border px-3 py-2.5 shadow-lg backdrop-blur-sm flex items-start gap-2 text-left',
                  repetitionNotice.tone === 'danger'
                    ? 'border-[#C84336]/55 bg-[#2A1614]/92 text-[#FBE4E1]'
                    : 'border-[#C99B52]/50 bg-[#251D15]/92 text-[#F6E8CC]',
                ].join(' ')}
              >
                <AlertIcon
                  className={[
                    'h-4 w-4 shrink-0 mt-0.5',
                    repetitionNotice.tone === 'danger' ? 'text-[#E5786E]' : 'text-[#DFB76A]',
                  ].join(' ')}
                />
                <div className="min-w-0 text-[11px] leading-snug">
                  <p className="font-semibold text-xs">{repetitionNotice.title}</p>
                  <p className="opacity-90 mt-0.5">{repetitionNotice.message}</p>
                </div>
              </div>
            )}
          </div>

          <ImmersivePlayerCard
            player={MOCK_OPPONENT}
            avatarSrc="/assets/avatar-black.jpg"
            color="BLACK"
            clockText="09:42"
            isActiveTurn={!gameEnded && gameState.currentPlayer === 'BLACK'}
            layout="flank"
          />

          <div className="self-start pt-4 xl:pt-6 w-full flex justify-center">
            {renderDesktopDrawOfferCard()}
          </div>
        </div>

        {/* CENTER HERO: Playable 9x10 Wooden Xiangqi Board */}
        <div className="w-full min-w-0 flex items-center justify-center">
          {boardElement}
        </div>

        {/* RIGHT FLANK: Red Player aligned identically with Black Player + cohesive Voice & Match Controls dock directly below */}
        <div className="grid grid-rows-[1fr_auto_1fr] items-center justify-items-center">
          <div aria-hidden="true" />
          <ImmersivePlayerCard
            player={CURRENT_USER}
            avatarSrc="/assets/avatar-red.jpg"
            color="RED"
            clockText="09:55"
            isActiveTurn={!gameEnded && gameState.currentPlayer === 'RED'}
            layout="flank"
          />

          <div className="self-start pt-4 xl:pt-6 w-full flex justify-center">
            <div className="w-full max-w-[220px] rounded-2xl border border-[#A67C3D]/22 bg-[#171411]/68 p-3 flex flex-col items-center gap-2.5 shadow-lg shadow-black/25">
              <GameVoiceControls layout="compact" />

              <div className="w-full h-px bg-[#A67C3D]/20" aria-hidden="true" />

              {renderDesktopActionControls()}
            </div>
          </div>
        </div>
      </div>

      {/* TABLET & MOBILE (< 1024px): Opponent -> Chessboard -> Current Player -> Voice & Match Controls */}
      <div className="lg:hidden flex flex-col items-center gap-3 pb-3">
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

        {repetitionNotice && (
          <div
            role="status"
            aria-live="polite"
            data-repetition-warning-mobile={repetitionNotice.type}
            className={[
              'w-full max-w-[460px] md:max-w-[592px] rounded-xl border px-3 py-2 shadow-md flex items-start gap-2 text-left',
              repetitionNotice.tone === 'danger'
                ? 'border-[#C84336]/55 bg-[#2A1614]/92 text-[#FBE4E1]'
                : 'border-[#C99B52]/50 bg-[#251D15]/92 text-[#F6E8CC]',
            ].join(' ')}
          >
            <AlertIcon
              className={[
                'h-4 w-4 shrink-0 mt-0.5',
                repetitionNotice.tone === 'danger' ? 'text-[#E5786E]' : 'text-[#DFB76A]',
              ].join(' ')}
            />
            <div className="min-w-0 text-xs leading-snug">
              <p className="font-semibold">{repetitionNotice.title}</p>
              <p className="opacity-90 mt-0.5">{repetitionNotice.message}</p>
            </div>
          </div>
        )}

        <div className="w-full max-w-[460px] md:max-w-[592px] rounded-2xl border border-[#A67C3D]/20 bg-[#171411]/62 px-3 py-2.5 flex flex-col items-center gap-2">
          <GameVoiceControls layout="inline" />

          {renderCompactActionControls()}
        </div>
      </div>

      {/* Resignation confirmation dialog (responsive across desktop/tablet/mobile) */}
      {pendingResignBy && !gameEnded && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Xác nhận đầu hàng"
          className="fixed inset-0 z-40 flex items-center justify-center bg-[#171512]/60 px-4"
        >
          <div className="w-full max-w-[340px] rounded-xl border border-[#B83A2F]/45 bg-[#1D1915]/96 px-5 py-5 text-center shadow-2xl space-y-4">
            <div className="space-y-1.5">
              <p className="text-base font-bold text-[#F2EBDD]">Xác nhận đầu hàng</p>
              <p className="text-xs text-[#C8B9A6] leading-relaxed">
                Bên{' '}
                <span className="font-semibold text-[#F2EBDD]">
                  {pendingResignBy === 'RED' ? 'Đỏ' : 'Đen'}
                </span>{' '}
                sẽ chịu thua ván cờ này. Bạn có chắc chắn muốn đầu hàng?
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={cancelResign}
                className="min-h-11 lg:min-h-9 rounded-lg border border-[#A67C3D]/35 bg-[#231E19] hover:bg-[#2C251F] px-4 text-xs font-medium text-[#D5C8B8] hover:text-[#F2EBDD] transition-colors cursor-pointer whitespace-nowrap"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={confirmResign}
                className="min-h-11 lg:min-h-9 flex-1 rounded-lg bg-[#B52A25] hover:bg-[#9D231F] px-3 text-xs font-semibold text-[#FDF8EE] transition-colors cursor-pointer whitespace-nowrap"
              >
                Xác nhận đầu hàng
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Compact, restrained end-of-game overlay */}
      {endSummary && !hideResultOverlay && (
        <div
          role="dialog"
          aria-modal="true"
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
                className="min-h-11 lg:min-h-9 flex-1 rounded-lg bg-[#B52A25] hover:bg-[#9D231F] text-xs font-semibold text-[#FDF8EE] transition-colors cursor-pointer"
              >
                Chơi ván mới
              </button>
              <button
                type="button"
                onClick={() => setHideResultOverlay(true)}
                className="min-h-11 lg:min-h-9 px-3 rounded-lg border border-[#A67C3D]/35 text-xs font-medium text-[#D5C8B8] hover:text-[#F2EBDD] transition-colors cursor-pointer"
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

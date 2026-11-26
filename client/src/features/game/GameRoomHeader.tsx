import { Link } from 'react-router-dom';
import { GameSoundControl } from '../audio';
import type { GameStatus, PieceColor } from './types';

interface GameRoomHeaderProps {
  roomCode: string;
  modeLabel?: string;
  currentPlayer: PieceColor;
  status: GameStatus;
  onResetGame?: () => void;
}

/** Minimal top HUD over the atmospheric game arena (no website nav or breadcrumbs) */
export function GameRoomHeader({
  roomCode,
  modeLabel = 'Chơi cục bộ · 2 người',
  currentPlayer,
  status,
  onResetGame,
}: GameRoomHeaderProps) {
  const isCheck = status === 'CHECK';
  const isFinished =
    status === 'CHECKMATE' ||
    status === 'STALEMATE' ||
    status === 'RESIGNED' ||
    status === 'DRAW';

  return (
    <header className="w-full shrink-0 flex items-center justify-between gap-3 h-8 text-xs sm:text-[13px] text-[#C8B9A6]">
      <Link
        to="/lobby"
        className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 -ml-2 font-medium text-[#D9CCBC] hover:text-[#FDF8EE] hover:bg-white/8 transition-colors whitespace-nowrap"
      >
        <span aria-hidden="true">←</span>
        <span>Thoát</span>
      </Link>

      <div className="flex items-center gap-2 min-w-0">
        {isCheck && (
          <>
            <span className="font-semibold text-[#E5786E] whitespace-nowrap">
              Chiếu tướng
            </span>
            <span className="text-[#8B7D6D]" aria-hidden="true">
              ·
            </span>
          </>
        )}

        {!isFinished && !isCheck && (
          <>
            <span className="hidden sm:inline text-[#D1C3B1] whitespace-nowrap">
              Lượt{' '}
              <span className={currentPlayer === 'RED' ? 'text-[#E37367] font-medium' : 'text-[#F2EBDD] font-medium'}>
                {currentPlayer === 'RED' ? 'Đỏ' : 'Đen'}
              </span>
            </span>
            <span className="hidden sm:inline text-[#8B7D6D]" aria-hidden="true">
              ·
            </span>
          </>
        )}

        <span className="font-semibold text-[#F4ECE0] tracking-wide whitespace-nowrap">
          Phòng #{roomCode}
        </span>
        <span className="hidden md:inline text-[#8B7D6D]" aria-hidden="true">
          ·
        </span>
        <span className="hidden md:inline text-[#C9A46B] whitespace-nowrap">
          {modeLabel}
        </span>

        {isFinished && onResetGame && (
          <button
            type="button"
            onClick={onResetGame}
            className="ml-1 rounded-md border border-[#B88745]/45 bg-[#231B15]/85 px-2.5 py-0.5 text-xs font-medium text-[#F2EBDD] hover:bg-[#2F241B] transition-colors cursor-pointer whitespace-nowrap"
          >
            Ván mới
          </button>
        )}

        <GameSoundControl />
      </div>
    </header>
  );
}

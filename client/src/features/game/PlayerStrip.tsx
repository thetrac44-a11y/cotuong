import { Avatar } from '../../components/ui/Avatar';
import type { MockPlayer } from '../../data/mockData';
import { GameClock } from './GameClock';
import type { PieceColor } from './types';

interface PlayerStripProps {
  player: MockPlayer;
  color: PieceColor;
  clockText: string;
  isActiveTurn: boolean;
}

/**
 * Extremely compact, unboxed player strip integrated with the wooden board.
 * Shows only: Avatar, Name, Elo, Color (Đỏ/Đen), and Clock.
 */
export function PlayerStrip({
  player,
  color,
  clockText,
  isActiveTurn,
}: PlayerStripProps) {
  return (
    <div className="w-full shrink-0 flex items-center justify-between gap-3 py-0.5">
      <div className="flex items-center gap-2.5 min-w-0">
        <Avatar
          code={player.avatarCode}
          tone={player.avatarTone}
          size="sm"
          label={player.displayName}
        />

        <div className="min-w-0">
          <div className="flex items-center gap-2 min-w-0">
            <p className="truncate text-sm font-semibold text-[#302820] leading-tight">
              {player.displayName}
            </p>
            {isActiveTurn && (
              <span
                className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#B83A2F]"
                title="Đang đến lượt"
              />
            )}
          </div>
          <p className="text-xs text-[#756654] leading-tight mt-0.5 truncate">
            <span>Elo {player.elo}</span>
            <span className="mx-1.5 text-[#B3A48F]">·</span>
            <span className={color === 'RED' ? 'text-[#B83A2F] font-medium' : 'text-[#756654]'}>
              {color === 'RED' ? 'Đỏ' : 'Đen'}
            </span>
          </p>
        </div>
      </div>

      <GameClock timeText={clockText} active={isActiveTurn} />
    </div>
  );
}

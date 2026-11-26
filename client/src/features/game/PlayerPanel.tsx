import { Avatar } from '../../components/ui/Avatar';
import { Badge } from '../../components/ui/Badge';
import type { MockPlayer } from '../../data/mockData';
import { GameClock } from './GameClock';
import type { PieceColor } from './types';

interface PlayerPanelProps {
  player: MockPlayer;
  color: PieceColor;
  clockText: string;
  isActiveTurn: boolean;
  isSelf?: boolean;
}

export function PlayerPanel({
  player,
  color,
  clockText,
  isActiveTurn,
  isSelf = false,
}: PlayerPanelProps) {
  return (
    <div
      className={[
        'w-full max-w-[460px] md:max-w-[520px] lg:max-w-[680px] mx-auto shrink-0 rounded-xl sm:rounded-2xl border px-3 py-1.5 sm:px-3.5 sm:py-2 flex items-center justify-between gap-2.5 transition-colors',
        isActiveTurn
          ? 'bg-[#241e19] border-[#dfb76a]/45 shadow-md shadow-black/25'
          : 'bg-[#1a1612]/90 border-white/10',
      ].join(' ')}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <Avatar
          code={player.avatarCode}
          tone={player.avatarTone}
          size="sm"
          online={player.online}
          label={player.displayName}
        />

        <div className="min-w-0">
          <div className="flex items-center gap-1.5 min-w-0">
            <p className="truncate text-[13px] sm:text-sm font-bold text-[#fdfaf5] leading-tight">
              {player.displayName}
            </p>
            {isSelf && (
              <span className="shrink-0 text-[11px] font-semibold text-[#dfb76a]">(Bạn)</span>
            )}
            <Badge
              tone={color === 'RED' ? 'crimson' : 'neutral'}
              className="hidden sm:inline-flex shrink-0 px-2 py-0 text-[11px]"
            >
              {color === 'RED' ? 'Quân Đỏ' : 'Quân Đen'}
            </Badge>
          </div>

          <div className="flex items-center gap-1.5 text-[11px] sm:text-xs text-[#9b8d7e] mt-0.5 leading-tight">
            <span className="sm:hidden font-semibold text-[#d2c6b8]">
              {color === 'RED' ? 'Đỏ' : 'Đen'}
            </span>
            <span className="sm:hidden">•</span>
            <span className="font-semibold text-[#f0d295] shrink-0">Elo {player.elo}</span>
            {isActiveTurn && (
              <>
                <span>•</span>
                <span className="text-[#6ee7b7] font-medium truncate">Đang đến lượt</span>
              </>
            )}
          </div>
        </div>
      </div>

      <GameClock timeText={clockText} active={isActiveTurn} />
    </div>
  );
}

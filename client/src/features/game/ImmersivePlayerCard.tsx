import type { MockPlayer } from '../../data/mockData';
import type { PieceColor } from './types';

interface ImmersivePlayerCardProps {
  player: MockPlayer;
  avatarSrc: string;
  color: PieceColor;
  clockText: string;
  isActiveTurn: boolean;
  /** 'flank' for Desktop LEFT/RIGHT side portrait; 'bar' for Tablet/Mobile horizontal strip */
  layout: 'flank' | 'bar';
}

/**
 * Game-style player identity display (NOT a SaaS dashboard card).
 * Shows only: Large portrait avatar, player name, Elo, color, optional rank, and game clock.
 */
export function ImmersivePlayerCard({
  player,
  avatarSrc,
  color,
  clockText,
  isActiveTurn,
  layout,
}: ImmersivePlayerCardProps) {
  const isRed = color === 'RED';
  const sealChar = isRed ? '帥' : '將';

  if (layout === 'bar') {
    return (
      <div className="w-full max-w-[460px] md:max-w-[560px] mx-auto flex items-center justify-between gap-3 px-1">
        <div className="flex items-center gap-3 min-w-0">
          {/* Framed game portrait */}
          <div className="relative shrink-0">
            <img
              src={avatarSrc}
              alt={player.displayName}
              className={[
                'h-12 w-12 sm:h-14 sm:w-14 rounded-xl object-cover border-2 shadow-md',
                isActiveTurn ? 'border-[#C99B52]' : 'border-[#76583A]/70',
              ].join(' ')}
            />
            <span
              className={[
                'absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full border text-[11px] font-black shadow-sm',
                isRed
                  ? 'bg-[#FAF3E6] text-[#B83A2F] border-[#B83A2F]'
                  : 'bg-[#F3EBDD] text-[#2D251E] border-[#3C3228]',
              ].join(' ')}
              style={{ fontFamily: 'var(--font-xiangqi)' }}
              aria-hidden="true"
            >
              {sealChar}
            </span>
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-1.5 min-w-0">
              <p className="truncate text-sm sm:text-[15px] font-semibold text-[#F5EFE4] leading-tight">
                {player.displayName}
              </p>
              {isActiveTurn && (
                <span
                  className="h-2 w-2 shrink-0 rounded-full bg-[#C99B52]"
                  title="Đang đến lượt"
                />
              )}
            </div>
            <p className="text-xs text-[#C5B7A5] mt-0.5 leading-tight truncate">
              <span>Elo {player.elo}</span>
              <span className="mx-1.5 text-[#7E7060]">·</span>
              <span className={isRed ? 'text-[#E37367] font-medium' : 'text-[#C5B7A5]'}>
                {isRed ? 'Đỏ' : 'Đen'}
              </span>
            </p>
          </div>
        </div>

        {/* Game clock */}
        <div
          className={[
            'shrink-0 rounded-lg px-3 py-1.5 font-mono text-base sm:text-lg font-bold tracking-wider tabular-nums',
            isActiveTurn
              ? 'bg-[#261B15]/90 border border-[#C99B52]/65 text-[#FDF8EE] shadow-sm'
              : 'bg-[#171513]/75 border border-[#A67C3D]/25 text-[#B5A796]',
          ].join(' ')}
          aria-label={`Đồng hồ thi đấu: ${clockText}`}
        >
          {clockText}
        </div>
      </div>
    );
  }

  // Desktop LEFT / RIGHT vertical flank composition
  return (
    <div className="flex flex-col items-center text-center gap-2.5 select-none">
      {/* Large sculpted portrait medallion */}
      <div className="relative">
        <div
          className={[
            'rounded-2xl p-[3px] transition-colors shadow-xl',
            isActiveTurn
              ? 'bg-gradient-to-b from-[#D6AE66] via-[#A67C3D] to-[#7D5728]'
              : 'bg-gradient-to-b from-[#8A7152]/70 to-[#45382B]/70',
          ].join(' ')}
        >
          <img
            src={avatarSrc}
            alt={player.displayName}
            className="h-24 w-24 xl:h-28 xl:w-28 rounded-[13px] object-cover block bg-[#211d19]"
          />
        </div>

        {/* Traditional piece seal badge on avatar corner */}
        <span
          className={[
            'absolute -bottom-1.5 -right-1.5 flex h-7 w-7 items-center justify-center rounded-full border-2 text-sm font-black shadow-md',
            isRed
              ? 'bg-[#FAF3E6] text-[#B83A2F] border-[#B83A2F]'
              : 'bg-[#F3EBDD] text-[#2D251E] border-[#3C3228]',
          ].join(' ')}
          style={{ fontFamily: 'var(--font-xiangqi)' }}
          aria-hidden="true"
        >
          {sealChar}
        </span>
      </div>

      {/* Focused player identity */}
      <div className="space-y-0.5 max-w-[180px] xl:max-w-[210px]">
        <p className="truncate text-sm xl:text-base font-semibold text-[#F6F0E5] drop-shadow-sm leading-snug">
          {player.displayName}
        </p>
        <p className="text-xs text-[#D1C3B1]">
          <span className="text-[#D4AF72] font-medium">Elo {player.elo}</span>
          <span className="mx-1.5 text-[#8A7D6D]">·</span>
          <span className={isRed ? 'text-[#E37367] font-semibold' : 'text-[#C8B9A6]'}>
            {isRed ? 'Đỏ' : 'Đen'}
          </span>
        </p>
        <p className="text-[11px] text-[#9E9080]">{player.rankTitle}</p>
      </div>

      {/* Game clock */}
      <div
        className={[
          'mt-0.5 min-w-[108px] rounded-lg px-4 py-1.5 font-mono text-lg xl:text-xl font-bold tracking-wider tabular-nums flex items-center justify-center gap-2',
          isActiveTurn
            ? 'bg-[#251A14]/90 border border-[#C99B52]/70 text-[#FDF8EE] shadow-md'
            : 'bg-[#171513]/75 border border-[#A67C3D]/25 text-[#B5A796]',
        ].join(' ')}
        aria-label={`Đồng hồ thi đấu: ${clockText}`}
      >
        {isActiveTurn && (
          <span
            className="h-2 w-2 rounded-full bg-[#C84336]"
            title="Đang đến lượt"
          />
        )}
        <span>{clockText}</span>
      </div>
    </div>
  );
}

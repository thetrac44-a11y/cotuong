interface GameClockProps {
  timeText: string;
  active: boolean;
}

/**
 * Restrained chess clock — subtle warm parchment & bronze emphasis for the active player.
 */
export function GameClock({ timeText, active }: GameClockProps) {
  return (
    <div
      className={[
        'inline-flex items-center rounded-md px-2.5 py-1 font-mono text-sm sm:text-[15px] tracking-wider tabular-nums shrink-0 transition-colors',
        active
          ? 'bg-[#E9DDC7] text-[#302820] font-bold border border-[#A67C3D]/45'
          : 'bg-transparent text-[#756654] font-medium border border-transparent',
      ].join(' ')}
      aria-label={`Đồng hồ thi đấu: ${timeText}`}
    >
      <span>{timeText}</span>
    </div>
  );
}

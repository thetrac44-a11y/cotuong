import { useState } from 'react';
import { Badge } from '../../components/ui/Badge';
import { Card } from '../../components/ui/Card';
import {
  MicIcon,
  MicOffIcon,
  VolumeIcon,
  VolumeOffIcon,
} from '../../components/ui/Icons';
import { vi } from '../../locales/vi';

type MicPlaceholderState = 'DISABLED' | 'CONNECTED' | 'MUTED';

/**
 * Isolated Voice Chat UI placeholder module (Milestone 1).
 * Strictly separated from game components; zero WebRTC / Socket.IO logic here.
 */
export function VoiceControlPanel() {
  // Per PRD §12.5, microphone always starts Disabled (never auto-enabled)
  const [micState, setMicState] = useState<MicPlaceholderState>('DISABLED');
  const [opponentMuted, setOpponentMuted] = useState(false);

  const cycleMicState = () => {
    setMicState((prev) => {
      if (prev === 'DISABLED') return 'CONNECTED';
      if (prev === 'CONNECTED') return 'MUTED';
      return 'CONNECTED';
    });
  };

  const micBadge =
    micState === 'CONNECTED'
      ? { tone: 'jade' as const, label: 'Đang bật (Mô phỏng)' }
      : micState === 'MUTED'
        ? { tone: 'danger' as const, label: 'Đã tắt micro' }
        : { tone: 'neutral' as const, label: 'Chưa bật micro' };

  return (
    <Card padded={false} className="p-3.5 space-y-2.5 border-[#dfb76a]/20 shrink-0">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={[
              'h-2.5 w-2.5 shrink-0 rounded-full',
              micState === 'CONNECTED' ? 'bg-[#38c495] animate-pulse' : 'bg-[#6b6055]',
            ].join(' ')}
          />
          <h2 className="text-sm font-bold text-[#fdfaf5] whitespace-nowrap">{vi.game.voiceTitle}</h2>
        </div>
        <Badge tone={micBadge.tone} className="whitespace-nowrap shrink-0">
          {micBadge.label}
        </Badge>
      </div>

      {/* Large >= 44px touch-friendly buttons on mobile/tablet, crisp compact on desktop */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={cycleMicState}
          className={[
            'min-h-11 lg:min-h-10 rounded-xl border px-2.5 py-2 flex items-center justify-center gap-1.5 text-xs font-semibold transition-all cursor-pointer',
            micState === 'CONNECTED'
              ? 'bg-[#27a47a]/20 border-[#38c495]/50 text-[#86efac]'
              : micState === 'MUTED'
                ? 'bg-rose-500/18 border-rose-400/45 text-rose-200'
                : 'bg-[#14110f] border-white/12 text-[#e2d7c8] hover:border-[#dfb76a]/40',
          ].join(' ')}
          aria-pressed={micState === 'CONNECTED'}
        >
          {micState === 'CONNECTED' ? (
            <MicIcon className="h-4 w-4 shrink-0" />
          ) : (
            <MicOffIcon className="h-4 w-4 shrink-0" />
          )}
          <span className="truncate">
            {micState === 'DISABLED'
              ? vi.game.micEnable
              : micState === 'CONNECTED'
                ? 'Tắt micro'
                : 'Bật lại micro'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setOpponentMuted((prev) => !prev)}
          className={[
            'min-h-11 lg:min-h-10 rounded-xl border px-2.5 py-2 flex items-center justify-center gap-1.5 text-xs font-semibold transition-all cursor-pointer',
            opponentMuted
              ? 'bg-amber-500/18 border-amber-400/45 text-amber-200'
              : 'bg-[#14110f] border-white/12 text-[#e2d7c8] hover:border-[#dfb76a]/40',
          ].join(' ')}
          aria-pressed={opponentMuted}
        >
          {opponentMuted ? (
            <VolumeOffIcon className="h-4 w-4 shrink-0" />
          ) : (
            <VolumeIcon className="h-4 w-4 shrink-0" />
          )}
          <span className="truncate">
            {opponentMuted ? 'Đã tắt đối thủ' : vi.game.muteOpponent}
          </span>
        </button>
      </div>

      <p className="text-[11px] text-[#877a6c] leading-snug">
        {vi.game.voicePlaceholderNote}. Không ghi âm.
      </p>
    </Card>
  );
}

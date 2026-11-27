import { useState } from 'react';
import {
  MicIcon,
  MicOffIcon,
  VolumeIcon,
  VolumeOffIcon,
} from '../../components/ui/Icons';

type GameVoiceState = 'OFF' | 'CONNECTING' | 'CONNECTED' | 'SPEAKING';

interface GameVoiceControlsProps {
  /** 'compact' stacks cleanly in bottom-right desktop flank; 'inline' fits tablet/mobile bar */
  layout: 'compact' | 'inline';
}

/**
 * Isolated Voice Chat controls for the immersive Game Room (Milestone 1 placeholder).
 * Strictly separated from game engine / board state; zero WebRTC / Socket.IO calls here.
 */
export function GameVoiceControls({ layout }: GameVoiceControlsProps) {
  // Per PRD §12.5, microphone starts off (never auto-enabled)
  const [voiceState, setVoiceState] = useState<GameVoiceState>('OFF');
  const [opponentMuted, setOpponentMuted] = useState(false);

  const cycleMicState = () => {
    setVoiceState((prev) => {
      if (prev === 'OFF') return 'CONNECTING';
      if (prev === 'CONNECTING') return 'CONNECTED';
      if (prev === 'CONNECTED') return 'SPEAKING';
      return 'OFF';
    });
  };

  const isMicActive = voiceState !== 'OFF';
  const statusLabel =
    voiceState === 'SPEAKING'
      ? 'Đang nói'
      : voiceState === 'CONNECTED'
        ? 'Voice đã kết nối'
        : voiceState === 'CONNECTING'
          ? 'Voice đang kết nối'
          : 'Voice chưa kết nối';

  const dotClass =
    voiceState === 'SPEAKING'
      ? 'bg-[#4EBF89] animate-pulse'
      : voiceState === 'CONNECTED'
        ? 'bg-[#4EBF89]'
        : voiceState === 'CONNECTING'
          ? 'bg-[#D4AF72] animate-pulse'
          : 'bg-[#7D7165]';

  if (layout === 'compact') {
    return (
      <div className="w-full space-y-2">
        <div className="flex items-center justify-center gap-1.5 text-[11px] text-[#CFC2B2]">
          <span className={`h-2 w-2 rounded-full ${dotClass}`} />
          <span>{statusLabel}</span>
        </div>

        <div className="flex flex-col gap-1.5">
          <button
            type="button"
            onClick={cycleMicState}
            aria-pressed={isMicActive}
            className={[
              'h-9 w-full rounded-lg px-3 inline-flex items-center justify-center gap-2 text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap',
              isMicActive
                ? 'bg-[#1D2B24]/85 border-[#4EBF89]/40 text-[#D8F3E5] hover:bg-[#23362D]/90'
                : 'bg-[#1B1815]/80 border-[#A67C3D]/25 text-[#E5D9CA] hover:bg-[#26211C]/90',
            ].join(' ')}
          >
            {isMicActive ? (
              <MicIcon className="h-3.5 w-3.5 shrink-0 text-[#4EBF89]" />
            ) : (
              <MicOffIcon className="h-3.5 w-3.5 shrink-0 text-[#A89A89]" />
            )}
            <span>{isMicActive ? 'Tắt mic' : 'Bật mic'}</span>
          </button>

          <button
            type="button"
            onClick={() => setOpponentMuted((prev) => !prev)}
            aria-pressed={opponentMuted}
            className={[
              'h-9 w-full rounded-lg px-3 inline-flex items-center justify-center gap-2 text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap',
              opponentMuted
                ? 'bg-[#2C2119]/85 border-[#C99B52]/45 text-[#F0D295]'
                : 'bg-[#1B1815]/80 border-[#A67C3D]/25 text-[#D5C8B8] hover:bg-[#26211C]/90 hover:text-[#F5EFE4]',
            ].join(' ')}
          >
            {opponentMuted ? (
              <VolumeOffIcon className="h-3.5 w-3.5 shrink-0 text-[#D4AF72]" />
            ) : (
              <VolumeIcon className="h-3.5 w-3.5 shrink-0 text-[#A89A89]" />
            )}
            <span>{opponentMuted ? 'Bật tiếng đối thủ' : 'Tắt tiếng đối thủ'}</span>
          </button>
        </div>
      </div>
    );
  }

  // Inline horizontal layout for Tablet & Mobile (>= 44px touch targets)
  return (
    <div className="flex flex-col items-center gap-2 w-full">
      <div className="flex items-center gap-1.5 text-xs text-[#CFC2B2]">
        <span className={`h-2 w-2 rounded-full ${dotClass}`} />
        <span>{statusLabel}</span>
      </div>

      <div className="grid grid-cols-2 gap-2 w-full max-w-[380px]">
        <button
          type="button"
          onClick={cycleMicState}
          aria-pressed={isMicActive}
          className={[
            'min-h-11 rounded-lg px-3 py-2 inline-flex items-center justify-center gap-1.5 text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap',
            isMicActive
              ? 'bg-[#1D2B24]/85 border-[#4EBF89]/40 text-[#D8F3E5]'
              : 'bg-[#1B1815]/80 border-[#A67C3D]/25 text-[#E5D9CA]',
          ].join(' ')}
        >
          {isMicActive ? (
            <MicIcon className="h-4 w-4 shrink-0 text-[#4EBF89]" />
          ) : (
            <MicOffIcon className="h-4 w-4 shrink-0 text-[#A89A89]" />
          )}
          <span>{isMicActive ? 'Tắt mic' : 'Bật mic'}</span>
        </button>

        <button
          type="button"
          onClick={() => setOpponentMuted((prev) => !prev)}
          aria-pressed={opponentMuted}
          className={[
            'min-h-11 rounded-lg px-3 py-2 inline-flex items-center justify-center gap-1.5 text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap',
            opponentMuted
              ? 'bg-[#2C2119]/85 border-[#C99B52]/45 text-[#F0D295]'
              : 'bg-[#1B1815]/80 border-[#A67C3D]/25 text-[#D5C8B8]',
          ].join(' ')}
        >
          {opponentMuted ? (
            <VolumeOffIcon className="h-4 w-4 shrink-0 text-[#D4AF72]" />
          ) : (
            <VolumeIcon className="h-4 w-4 shrink-0 text-[#A89A89]" />
          )}
          <span>{opponentMuted ? 'Bật tiếng đối thủ' : 'Tắt tiếng đối thủ'}</span>
        </button>
      </div>
    </div>
  );
}

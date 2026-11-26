import { useState } from 'react';
import {
  MicIcon,
  MicOffIcon,
  VolumeIcon,
  VolumeOffIcon,
} from '../../components/ui/Icons';

type VoiceState = 'DISCONNECTED' | 'CONNECTED' | 'SPEAKING';

/**
 * Isolated, visually subtle Voice Chat control bar (Milestone 1 placeholder).
 * Strictly separated from game logic; zero WebRTC / Socket.IO calls here.
 */
export function CompactVoiceBar() {
  const [voiceState, setVoiceState] = useState<VoiceState>('DISCONNECTED');
  const [opponentMuted, setOpponentMuted] = useState(false);

  const cycleVoiceState = () => {
    setVoiceState((prev) => {
      if (prev === 'DISCONNECTED') return 'CONNECTED';
      if (prev === 'CONNECTED') return 'SPEAKING';
      return 'DISCONNECTED';
    });
  };

  const isMicOn = voiceState !== 'DISCONNECTED';
  const statusText =
    voiceState === 'SPEAKING'
      ? 'Đang nói'
      : voiceState === 'CONNECTED'
        ? 'Voice đang kết nối'
        : 'Voice chưa kết nối';

  return (
    <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 sm:gap-3">
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={cycleVoiceState}
          aria-pressed={isMicOn}
          className={[
            'min-h-11 sm:min-h-9 rounded-lg px-2.5 py-1.5 inline-flex items-center gap-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap',
            isMicOn
              ? 'bg-[#E9DDC7] text-[#302820]'
              : 'text-[#756654] hover:text-[#302820] hover:bg-[#E9DDC7]/70',
          ].join(' ')}
        >
          {isMicOn ? (
            <MicIcon className="h-3.5 w-3.5 shrink-0 text-[#3D7A5A]" />
          ) : (
            <MicOffIcon className="h-3.5 w-3.5 shrink-0" />
          )}
          <span>{isMicOn ? 'Tắt mic' : 'Bật mic'}</span>
        </button>

        <button
          type="button"
          onClick={() => setOpponentMuted((prev) => !prev)}
          aria-pressed={opponentMuted}
          className={[
            'min-h-11 sm:min-h-9 rounded-lg px-2.5 py-1.5 inline-flex items-center gap-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap',
            opponentMuted
              ? 'bg-[#E9DDC7] text-[#A67C3D]'
              : 'text-[#756654] hover:text-[#302820] hover:bg-[#E9DDC7]/70',
          ].join(' ')}
        >
          {opponentMuted ? (
            <VolumeOffIcon className="h-3.5 w-3.5 shrink-0" />
          ) : (
            <VolumeIcon className="h-3.5 w-3.5 shrink-0" />
          )}
          <span>{opponentMuted ? 'Bật tiếng đối thủ' : 'Tắt tiếng đối thủ'}</span>
        </button>
      </div>

      {/* Subtle connection / speaking state */}
      <span className="inline-flex items-center gap-1.5 text-xs text-[#756654] whitespace-nowrap">
        <span
          className={[
            'h-1.5 w-1.5 rounded-full transition-colors',
            voiceState === 'SPEAKING'
              ? 'bg-[#3D7A5A] animate-pulse'
              : voiceState === 'CONNECTED'
                ? 'bg-[#3D7A5A]'
                : 'bg-[#B3A48F]',
          ].join(' ')}
        />
        <span>{statusText}</span>
      </span>
    </div>
  );
}

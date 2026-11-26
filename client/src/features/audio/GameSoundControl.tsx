import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { VolumeIcon, VolumeOffIcon } from '../../components/ui/Icons';
import { soundManager } from './SoundManager';

function subscribeSoundSettings(onStoreChange: () => void) {
  return soundManager.subscribe(onStoreChange);
}

/**
 * Restrained SFX toggle + independent volume controls popover for GameRoomHeader.
 * Controls ONLY Xiangqi game sound effects (board SFX + independent check notification volume)
 * — completely independent of Voice Chat and always respects global sound mute.
 */
export function GameSoundControl() {
  const enabled = useSyncExternalStore(
    subscribeSoundSettings,
    () => soundManager.isEnabled(),
    () => true
  );
  const volume = useSyncExternalStore(
    subscribeSoundSettings,
    () => soundManager.getVolume(),
    () => 0.8
  );
  const checkVolume = useSyncExternalStore(
    subscribeSoundSettings,
    () => soundManager.getCheckVolume(),
    () => 0.85
  );

  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutsideClick = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [open]);

  const boardPercent = Math.round(volume * 100);
  const checkPercent = Math.round(checkVolume * 100);
  const isAudible = enabled && (volume > 0 || checkVolume > 0);

  return (
    <div ref={containerRef} className="relative flex items-center">
      <button
        type="button"
        onClick={() => {
          soundManager.unlock();
          setOpen((prev) => !prev);
        }}
        aria-label="Âm thanh bàn cờ"
        aria-expanded={open}
        aria-haspopup="dialog"
        title={isAudible ? `Âm thanh bàn cờ (${boardPercent}%)` : 'Âm thanh bàn cờ đang tắt'}
        className="h-7 w-7 rounded-md inline-flex items-center justify-center text-[#CFC2B2] hover:text-[#FDF8EE] hover:bg-white/8 transition-colors cursor-pointer"
      >
        {isAudible ? (
          <VolumeIcon className="h-3.5 w-3.5 text-[#C9A46B]" />
        ) : (
          <VolumeOffIcon className="h-3.5 w-3.5 text-[#8E8172]" />
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Cài đặt âm thanh bàn cờ"
          className="absolute right-0 top-9 z-40 w-56 rounded-lg border border-[#A67C3D]/35 bg-[#1C1814]/96 p-3 shadow-xl space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#F2EBDD]">Âm thanh bàn cờ</span>
            <button
              type="button"
              onClick={() => {
                soundManager.unlock();
                const nextEnabled = !enabled;
                soundManager.setEnabled(nextEnabled);
                if (nextEnabled) {
                  soundManager.playSelect();
                }
              }}
              aria-pressed={enabled}
              className={[
                'rounded px-2 py-0.5 text-[11px] font-medium border transition-colors cursor-pointer',
                enabled
                  ? 'border-[#C9A46B]/45 bg-[#2A2218] text-[#F0D295]'
                  : 'border-[#756654]/40 bg-[#171411] text-[#9E9080]',
              ].join(' ')}
            >
              {enabled ? 'Đang bật' : 'Đang tắt'}
            </button>
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px] text-[#BEB09E]">
              <label htmlFor="xq-sfx-volume">Âm lượng quân cờ</label>
              <span className="tabular-nums text-[#E5D7C3]">{boardPercent}%</span>
            </div>
            <input
              id="xq-sfx-volume"
              type="range"
              min={0}
              max={100}
              step={5}
              value={boardPercent}
              disabled={!enabled}
              onChange={(e) => {
                soundManager.unlock();
                soundManager.setVolume(Number(e.target.value) / 100);
              }}
              className="w-full accent-[#C9A46B] disabled:opacity-45 cursor-pointer"
            />
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px] text-[#BEB09E]">
              <label htmlFor="xq-check-volume">Âm lượng báo chiếu</label>
              <span className="tabular-nums text-[#E5D7C3]">{checkPercent}%</span>
            </div>
            <input
              id="xq-check-volume"
              type="range"
              min={0}
              max={100}
              step={5}
              value={checkPercent}
              disabled={!enabled}
              onChange={(e) => {
                soundManager.unlock();
                soundManager.setCheckVolume(Number(e.target.value) / 100);
              }}
              className="w-full accent-[#C9A46B] disabled:opacity-45 cursor-pointer"
            />
          </div>

          <p className="text-[10px] leading-snug text-[#948676]">
            Độc lập với âm lượng voice chat.
          </p>
        </div>
      )}
    </div>
  );
}

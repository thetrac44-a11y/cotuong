import { FlagIcon, HandshakeIcon } from '../../components/ui/Icons';

interface MinimalGameActionsProps {
  onAction: (action: 'DRAW' | 'RESIGN') => void;
}

/**
 * Quiet, compact Draw & Resign controls with no card container.
 */
export function MinimalGameActions({ onAction }: MinimalGameActionsProps) {
  return (
    <div className="flex items-center justify-center sm:justify-end gap-1.5">
      <button
        type="button"
        onClick={() => onAction('DRAW')}
        className="min-h-11 sm:min-h-9 rounded-lg px-2.5 py-1.5 inline-flex items-center gap-1.5 text-xs font-medium text-[#756654] hover:text-[#302820] hover:bg-[#E9DDC7]/70 transition-colors cursor-pointer whitespace-nowrap"
      >
        <HandshakeIcon className="h-3.5 w-3.5 shrink-0" />
        <span>Đề nghị hòa</span>
      </button>

      <button
        type="button"
        onClick={() => onAction('RESIGN')}
        className="min-h-11 sm:min-h-9 rounded-lg px-2.5 py-1.5 inline-flex items-center gap-1.5 text-xs font-medium text-[#756654] hover:text-[#B83A2F] hover:bg-[#B83A2F]/8 transition-colors cursor-pointer whitespace-nowrap"
      >
        <FlagIcon className="h-3.5 w-3.5 shrink-0" />
        <span>Đầu hàng</span>
      </button>
    </div>
  );
}

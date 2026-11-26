import { useState } from 'react';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { FlagIcon, HandshakeIcon } from '../../components/ui/Icons';
import { vi } from '../../locales/vi';

export function GameActionsBar() {
  const [feedback, setFeedback] = useState<string | null>(null);

  return (
    <Card padded={false} className="p-3.5 space-y-2.5 shrink-0">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-bold text-[#fdfaf5]">Hành động trận đấu</h2>
        <span className="text-[11px] text-[#877a6c]">Mô phỏng UI</span>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <Button
          variant="outline"
          className="h-auto min-h-11 lg:min-h-10 whitespace-nowrap px-3 text-xs sm:text-sm"
          onClick={() =>
            setFeedback('Đã bấm "Đề nghị hòa" (nút mô phỏng UI — chưa kết nối server).')
          }
        >
          <HandshakeIcon className="h-4 w-4 shrink-0 text-[#f0d295]" />
          {vi.game.offerDraw}
        </Button>

        <Button
          variant="danger"
          className="h-auto min-h-11 lg:min-h-10 whitespace-nowrap px-3 text-xs sm:text-sm"
          onClick={() =>
            setFeedback('Đã bấm "Đầu hàng" (nút mô phỏng UI — chưa kết nối server).')
          }
        >
          <FlagIcon className="h-4 w-4 shrink-0" />
          {vi.game.resign}
        </Button>
      </div>

      {feedback && (
        <p className="rounded-lg border border-[#dfb76a]/25 bg-[#dfb76a]/10 px-2.5 py-1.5 text-[11px] text-[#f0d295] leading-snug">
          {feedback}
        </p>
      )}
    </Card>
  );
}

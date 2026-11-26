import { useState } from 'react';
import { Badge } from '../../components/ui/Badge';
import { Card } from '../../components/ui/Card';
import { HistoryIcon } from '../../components/ui/Icons';
import { StateNotice } from '../../components/ui/StateNotice';
import { MOCK_MOVE_HISTORY } from '../../data/mockData';
import { vi } from '../../locales/vi';

export function MoveHistoryPanel() {
  const [showSampleMoves, setShowSampleMoves] = useState(true);

  return (
    <Card
      padded={false}
      className="p-3.5 flex flex-col gap-2.5 lg:flex-1 lg:min-h-0"
    >
      <div className="flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2">
          <HistoryIcon className="h-4 w-4 text-[#dfb76a]" />
          <h2 className="text-sm font-bold text-[#fdfaf5]">{vi.game.moveHistory}</h2>
        </div>

        <button
          type="button"
          onClick={() => setShowSampleMoves((prev) => !prev)}
          className="text-[11px] font-semibold text-[#dfb76a] hover:underline cursor-pointer"
        >
          {showSampleMoves ? 'Xem trạng thái trống' : 'Xem dữ liệu mẫu'}
        </button>
      </div>

      {!showSampleMoves ? (
        <StateNotice
          tone="empty"
          title="Chưa có nước đi nào"
          description="Trận đấu đang ở thế cờ khai cuộc. Lịch sử nước đi sẽ hiển thị tại đây khi bắt đầu thi đấu."
        />
      ) : (
        <div className="flex flex-col gap-2 flex-1 min-h-0">
          <div className="flex items-center justify-between text-[11px] text-[#877a6c] px-1 shrink-0">
            <span>Ký hiệu nước đi mẫu</span>
            <Badge tone="neutral">{MOCK_MOVE_HISTORY.length} lượt</Badge>
          </div>

          <div className="max-h-56 lg:max-h-none lg:flex-1 lg:min-h-0 overflow-y-auto rounded-xl border border-white/8 bg-[#14110f] divide-y divide-white/6">
            <div className="sticky top-0 grid grid-cols-12 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#877a6c] bg-[#1a1512]">
              <span className="col-span-2">#</span>
              <span className="col-span-5 text-[#fca5a5]">Đỏ</span>
              <span className="col-span-5 text-[#d2c6b8]">Đen</span>
            </div>

            {MOCK_MOVE_HISTORY.map((entry) => (
              <div
                key={entry.turn}
                className="grid grid-cols-12 px-3 py-1.5 text-xs font-mono hover:bg-white/4"
              >
                <span className="col-span-2 text-[#877a6c]">{entry.turn}.</span>
                <span className="col-span-5 font-semibold text-[#fdfaf5]">{entry.redMove}</span>
                <span className="col-span-5 text-[#c5b9aa]">{entry.blackMove ?? '—'}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </Card>
  );
}

import { useState } from 'react';
import { Avatar } from '../../components/ui/Avatar';
import { SearchIcon } from '../../components/ui/Icons';
import { StateNotice } from '../../components/ui/StateNotice';
import { CURRENT_USER, MOCK_LEADERBOARD } from '../../data/mockData';

export function LeaderboardPage() {
  const [query, setQuery] = useState('');

  const normalized = query.trim().toLowerCase();
  const filteredPlayers = MOCK_LEADERBOARD.filter((player) => {
    if (!normalized) return true;
    return (
      player.displayName.toLowerCase().includes(normalized) ||
      player.username.toLowerCase().includes(normalized)
    );
  });

  return (
    <div className="space-y-6">
      {/* Header + search */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#76583A]/15 pb-5">
        <div className="space-y-1">
          <p className="text-xs font-medium uppercase tracking-[0.18em] text-[#A67C3D]">
            Xếp hạng Elo
          </p>
          <h1
            className="text-2xl sm:text-3xl font-bold text-[#302820]"
            style={{ fontFamily: 'var(--font-serif)' }}
          >
            Bảng xếp hạng kỳ thủ
          </h1>
        </div>

        <div className="relative w-full md:w-72">
          <SearchIcon className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#756654]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm theo tên hoặc username..."
            className="h-10 w-full rounded-lg border border-[#76583A]/20 bg-[#FAF5EB] pl-9 pr-3.5 text-sm text-[#302820] placeholder:text-[#9A8B78] focus:border-[#A67C3D] focus:outline-none"
            aria-label="Tìm kiếm kỳ thủ"
          />
        </div>
      </div>

      {/* Clean unboxed ranked list */}
      {filteredPlayers.length === 0 ? (
        <StateNotice
          tone="empty"
          title="Không tìm thấy kỳ thủ phù hợp"
          description={`Không có kỳ thủ nào khớp với "${query}".`}
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#76583A]/20 text-xs font-medium text-[#756654]">
                <th className="py-3 pr-4 w-14">Hạng</th>
                <th className="py-3 px-3">Kỳ thủ</th>
                <th className="py-3 px-3 text-right">Elo</th>
                <th className="hidden sm:table-cell py-3 px-3 text-right">Thắng / Thua / Hòa</th>
                <th className="hidden sm:table-cell py-3 pl-3 text-right">Tỷ lệ thắng</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#76583A]/12 text-sm">
              {filteredPlayers.map((player) => {
                const globalRank =
                  MOCK_LEADERBOARD.findIndex((item) => item.id === player.id) + 1;
                const isCurrentUser = player.id === CURRENT_USER.id;
                const winRate = Math.round((player.wins / player.totalGames) * 100);

                return (
                  <tr
                    key={player.id}
                    className={
                      isCurrentUser
                        ? 'bg-[#E9DDC7]/80'
                        : 'hover:bg-[#E9DDC7]/40 transition-colors'
                    }
                  >
                    <td className="py-3.5 pr-4 font-mono font-semibold text-[#A67C3D] tabular-nums">
                      #{globalRank}
                    </td>
                    <td className="py-3.5 px-3">
                      <div className="flex items-center gap-3">
                        <Avatar
                          code={player.avatarCode}
                          tone={player.avatarTone}
                          size="sm"
                          online={player.online}
                        />
                        <div className="min-w-0">
                          <p className="font-semibold text-[#302820] flex items-center gap-2">
                            <span className="truncate">{player.displayName}</span>
                            {isCurrentUser && (
                              <span className="text-xs font-medium text-[#B83A2F]">(Bạn)</span>
                            )}
                          </p>
                          <p className="text-xs text-[#756654]">
                            @{player.username} · {player.rankTitle}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono font-bold text-[#302820] tabular-nums">
                      {player.elo}
                    </td>
                    <td className="hidden sm:table-cell py-3.5 px-3 text-right text-xs text-[#756654] tabular-nums">
                      <span className="text-[#3D7A5A] font-medium">{player.wins}</span> /{' '}
                      <span className="text-[#B83A2F]">{player.losses}</span> / {player.draws}
                    </td>
                    <td className="hidden sm:table-cell py-3.5 pl-3 text-right font-medium text-[#302820] tabular-nums">
                      {winRate}%
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

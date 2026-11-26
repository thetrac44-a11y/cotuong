import { useState, type FormEvent } from 'react';
import { Avatar } from '../../components/ui/Avatar';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { StateNotice } from '../../components/ui/StateNotice';
import {
  CURRENT_USER,
  MOCK_MATCH_HISTORY,
  PRESET_AVATARS,
  type MockPlayer,
} from '../../data/mockData';

type HistoryFilter = 'ALL' | 'RANKED' | 'CASUAL';

export function ProfilePage() {
  const [profile, setProfile] = useState<MockPlayer>(CURRENT_USER);
  const [editing, setEditing] = useState(false);
  const [draftName, setDraftName] = useState(CURRENT_USER.displayName);
  const [draftAvatar, setDraftAvatar] = useState(CURRENT_USER.avatarCode);
  const [draftTone, setDraftTone] = useState<MockPlayer['avatarTone']>(CURRENT_USER.avatarTone);
  const [saveMessage, setSaveMessage] = useState('');
  const [historyFilter, setHistoryFilter] = useState<HistoryFilter>('ALL');

  const winRate =
    profile.totalGames > 0 ? Math.round((profile.wins / profile.totalGames) * 1000) / 10 : 0;

  const filteredMatches = MOCK_MATCH_HISTORY.filter((match) =>
    historyFilter === 'ALL' ? true : match.mode === historyFilter
  );

  const handleSaveProfile = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!draftName.trim()) return;

    setProfile((prev) => ({
      ...prev,
      displayName: draftName.trim(),
      avatarCode: draftAvatar,
      avatarTone: draftTone,
    }));
    setEditing(false);
    setSaveMessage('Đã cập nhật hồ sơ cục bộ (dữ liệu mẫu).');
  };

  return (
    <div className="space-y-8">
      {/* Unboxed editorial profile header */}
      <section className="flex flex-col md:flex-row md:items-center justify-between gap-5 border-b border-[#76583A]/15 pb-6">
        <div className="flex items-center gap-4">
          <Avatar
            code={profile.avatarCode}
            tone={profile.avatarTone}
            size="lg"
            online={profile.online}
            label={profile.displayName}
          />
          <div className="space-y-1">
            <h1
              className="text-2xl sm:text-3xl font-bold text-[#302820]"
              style={{ fontFamily: 'var(--font-serif)' }}
            >
              {profile.displayName}
            </h1>
            <p className="text-sm text-[#756654]">
              @{profile.username} · {profile.rankTitle} · Tham gia {profile.memberSince}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="text-left md:text-right">
            <p className="text-xs text-[#756654]">Điểm Elo</p>
            <p className="text-2xl font-bold text-[#A67C3D] font-mono tabular-nums leading-tight">
              {profile.elo}
            </p>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setEditing((v) => !v);
              setSaveMessage('');
            }}
          >
            {editing ? 'Đóng' : 'Chỉnh sửa'}
          </Button>
        </div>
      </section>

      {saveMessage && <StateNotice tone="success" title={saveMessage} />}

      {editing && (
        <form
          onSubmit={handleSaveProfile}
          className="rounded-xl border border-[#76583A]/15 bg-[#E9DDC7]/60 p-5 space-y-4"
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input
              label="Tên hiển thị"
              value={draftName}
              onChange={(e) => setDraftName(e.target.value)}
              maxLength={30}
            />

            <div className="space-y-1.5">
              <p className="text-xs font-medium text-[#756654]">Biểu tượng đại diện</p>
              <div className="flex flex-wrap gap-2">
                {PRESET_AVATARS.map((preset) => {
                  const selected = draftAvatar === preset.code;
                  return (
                    <button
                      key={preset.code}
                      type="button"
                      onClick={() => {
                        setDraftAvatar(preset.code);
                        setDraftTone(preset.tone);
                      }}
                      className={[
                        'flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer',
                        selected
                          ? 'border-[#A67C3D] bg-[#F3EBDD] text-[#302820]'
                          : 'border-[#76583A]/15 bg-transparent text-[#756654] hover:text-[#302820]',
                      ].join(' ')}
                    >
                      <Avatar code={preset.code} tone={preset.tone} size="sm" />
                      <span>{preset.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <Button variant="ghost" size="sm" onClick={() => setEditing(false)}>
              Hủy
            </Button>
            <Button type="submit" size="sm">
              Lưu thay đổi
            </Button>
          </div>
        </form>
      )}

      {/* Minimal inline stats strip (no 4 bordered cards) */}
      <section className="grid grid-cols-2 sm:grid-cols-4 gap-6 border-b border-[#76583A]/15 pb-6">
        <div>
          <p className="text-xs text-[#756654]">Thắng</p>
          <p className="text-2xl font-bold text-[#3D7A5A] tabular-nums mt-0.5">{profile.wins}</p>
        </div>
        <div>
          <p className="text-xs text-[#756654]">Thua</p>
          <p className="text-2xl font-bold text-[#B83A2F] tabular-nums mt-0.5">{profile.losses}</p>
        </div>
        <div>
          <p className="text-xs text-[#756654]">Hòa</p>
          <p className="text-2xl font-bold text-[#A67C3D] tabular-nums mt-0.5">{profile.draws}</p>
        </div>
        <div>
          <p className="text-xs text-[#756654]">Tổng trận · Tỷ lệ thắng</p>
          <p className="text-2xl font-bold text-[#302820] tabular-nums mt-0.5">
            {profile.totalGames}{' '}
            <span className="text-sm font-normal text-[#756654]">({winRate}%)</span>
          </p>
        </div>
      </section>

      {/* Match History list */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2
            className="text-lg font-bold text-[#302820]"
            style={{ fontFamily: 'var(--font-serif)' }}
          >
            Lịch sử trận đấu
          </h2>

          <div className="flex items-center gap-4 text-xs">
            {(
              [
                ['ALL', 'Tất cả'],
                ['RANKED', 'Xếp hạng'],
                ['CASUAL', 'Đấu thường'],
              ] as const
            ).map(([filterKey, label]) => (
              <button
                key={filterKey}
                type="button"
                onClick={() => setHistoryFilter(filterKey)}
                className={[
                  'pb-1 transition-colors cursor-pointer',
                  historyFilter === filterKey
                    ? 'font-semibold text-[#302820] border-b border-[#B83A2F]'
                    : 'text-[#756654] hover:text-[#302820]',
                ].join(' ')}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="divide-y divide-[#76583A]/15 border-t border-[#76583A]/15">
          {filteredMatches.map((match) => (
            <div
              key={match.id}
              className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className={[
                    'w-12 text-xs font-semibold shrink-0',
                    match.result === 'WIN'
                      ? 'text-[#3D7A5A]'
                      : match.result === 'LOSS'
                        ? 'text-[#B83A2F]'
                        : 'text-[#A67C3D]',
                  ].join(' ')}
                >
                  {match.result === 'WIN' ? 'Thắng' : match.result === 'LOSS' ? 'Thua' : 'Hòa'}
                </span>

                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-[#302820]">
                    vs {match.opponentName}{' '}
                    <span className="text-xs text-[#756654]">({match.opponentElo})</span>
                  </p>
                  <p className="text-xs text-[#756654]">
                    {match.playerColor === 'RED' ? 'Đỏ' : 'Đen'} · {match.reason} ·{' '}
                    {match.movesCount} nước
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between sm:justify-end gap-4 text-xs">
                <span className="text-[#756654]">
                  {match.mode === 'RANKED' ? 'Ranked' : 'Casual'}
                </span>
                <span
                  className={[
                    'font-mono font-semibold w-16 text-right tabular-nums',
                    match.eloDelta === null
                      ? 'text-[#756654]'
                      : match.eloDelta > 0
                        ? 'text-[#3D7A5A]'
                        : match.eloDelta < 0
                          ? 'text-[#B83A2F]'
                          : 'text-[#A67C3D]',
                  ].join(' ')}
                >
                  {match.eloDelta === null
                    ? '—'
                    : match.eloDelta > 0
                      ? `+${match.eloDelta}`
                      : `${match.eloDelta}`}
                </span>
                <span className="text-[#756654] w-28 text-right">{match.playedAt}</span>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

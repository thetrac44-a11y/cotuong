import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Avatar } from '../../components/ui/Avatar';
import { Button } from '../../components/ui/Button';
import { CheckIcon, CopyIcon } from '../../components/ui/Icons';
import { Input } from '../../components/ui/Input';
import { StateNotice } from '../../components/ui/StateNotice';
import { CURRENT_USER } from '../../data/mockData';

type MatchMode = 'RANKED' | 'CASUAL';
type RoomTimeOption = '10_MIN' | 'UNLIMITED';
type HostColorOption = 'RED' | 'BLACK' | 'RANDOM';

export function LobbyPage() {
  const navigate = useNavigate();

  const [selectedMode, setSelectedMode] = useState<MatchMode>('RANKED');
  const [isSearching, setIsSearching] = useState(false);

  const [roomTime, setRoomTime] = useState<RoomTimeOption>('10_MIN');
  const [hostColor, setHostColor] = useState<HostColorOption>('RED');
  const [createdRoomCode, setCreatedRoomCode] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const [joinCode, setJoinCode] = useState('');
  const [joinError, setJoinError] = useState('');

  const handleCreateRoom = () => {
    setCreatedRoomCode('XQ8K4M');
    setCopied(false);
  };

  const handleCopyCode = () => {
    if (!createdRoomCode) return;
    if (navigator.clipboard) {
      void navigator.clipboard.writeText(createdRoomCode).catch(() => {});
    }
    setCopied(true);
  };

  const handleJoinRoom = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleaned = joinCode.trim().toUpperCase();
    if (cleaned.length < 4) {
      setJoinError('Mã phòng chưa hợp lệ (ROOM_001). Nhập mã 6 ký tự, ví dụ XQ8K4M.');
      return;
    }
    setJoinError('');
    navigate(`/game/${cleaned}`);
  };

  return (
    <div className="space-y-8">
      {/* Header strip */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#76583A]/15 pb-5">
        <div className="space-y-1">
          <p className="text-xs font-medium uppercase tracking-[0.18em] text-[#A67C3D]">
            Sảnh chơi
          </p>
          <h1
            className="text-2xl sm:text-3xl font-bold text-[#302820]"
            style={{ fontFamily: 'var(--font-serif)' }}
          >
            Chọn bàn đấu
          </h1>
        </div>

        <div className="flex items-center gap-3">
          <Avatar
            code={CURRENT_USER.avatarCode}
            tone={CURRENT_USER.avatarTone}
            size="sm"
            online
          />
          <div className="text-xs sm:text-sm">
            <p className="font-semibold text-[#302820] leading-tight">{CURRENT_USER.displayName}</p>
            <p className="text-xs text-[#756654] mt-0.5">
              Elo {CURRENT_USER.elo} · {CURRENT_USER.wins}T – {CURRENT_USER.losses}B – {CURRENT_USER.draws}H
            </p>
          </div>
        </div>
      </div>

      {/* Clean two-column layout separated by whitespace & hairline */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
        {/* Matchmaking */}
        <section className="lg:col-span-7 space-y-5">
          <div className="space-y-1">
            <h2
              className="text-lg font-bold text-[#302820]"
              style={{ fontFamily: 'var(--font-serif)' }}
            >
              Tìm đối thủ tự động
            </h2>
            <p className="text-sm text-[#756654]">
              Ghép 1v1 theo trình độ Elo hoặc đấu thường giao lưu.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => {
                setSelectedMode('RANKED');
                setIsSearching(false);
              }}
              className={[
                'text-left rounded-xl border p-4 transition-colors cursor-pointer space-y-1.5',
                selectedMode === 'RANKED'
                  ? 'border-[#B83A2F]/50 bg-[#E9DDC7]'
                  : 'border-[#76583A]/15 bg-[#EFE6D5]/60 hover:bg-[#E9DDC7]/75',
              ].join(' ')}
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-[#302820]">Đấu Xếp Hạng</span>
                <span className="text-xs font-medium text-[#A67C3D]">Tính Elo</span>
              </div>
              <p className="text-xs text-[#756654] leading-relaxed">
                10 phút/người, không cộng giờ. Ưu tiên đối thủ có Elo gần nhau.
              </p>
            </button>

            <button
              type="button"
              onClick={() => {
                setSelectedMode('CASUAL');
                setIsSearching(false);
              }}
              className={[
                'text-left rounded-xl border p-4 transition-colors cursor-pointer space-y-1.5',
                selectedMode === 'CASUAL'
                  ? 'border-[#A67C3D]/55 bg-[#E9DDC7]'
                  : 'border-[#76583A]/15 bg-[#EFE6D5]/60 hover:bg-[#E9DDC7]/75',
              ].join(' ')}
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-[#302820]">Đấu Thường</span>
                <span className="text-xs text-[#756654]">Không tính Elo</span>
              </div>
              <p className="text-xs text-[#756654] leading-relaxed">
                Luyện tập thoải mái và trò chuyện giọng nói không áp lực điểm số.
              </p>
            </button>
          </div>

          {isSearching ? (
            <StateNotice
              tone="loading"
              title={`Đang tìm đối thủ ${selectedMode === 'RANKED' ? 'Xếp hạng (±100 Elo)' : 'Đấu thường'}...`}
              description="Trạng thái tìm trận mô phỏng (chưa kết nối WebSocket)."
              action={
                <div className="flex items-center gap-2">
                  <Link to="/game">
                    <Button size="sm" variant="secondary">
                      Vào bàn mẫu
                    </Button>
                  </Link>
                  <Button size="sm" variant="danger" onClick={() => setIsSearching(false)}>
                    Hủy
                  </Button>
                </div>
              }
            />
          ) : (
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Button size="lg" onClick={() => setIsSearching(true)}>
                Tìm trận {selectedMode === 'RANKED' ? 'Xếp Hạng' : 'Đấu Thường'}
              </Button>
              <Link to="/game">
                <Button size="lg" variant="outline">
                  Mở bàn cờ mẫu
                </Button>
              </Link>
            </div>
          )}
        </section>

        {/* Private Room */}
        <section className="lg:col-span-5 space-y-6 lg:border-l lg:border-[#76583A]/15 lg:pl-8">
          <div className="space-y-4">
            <div className="space-y-1">
              <h2
                className="text-lg font-bold text-[#302820]"
                style={{ fontFamily: 'var(--font-serif)' }}
              >
                Phòng riêng
              </h2>
              <p className="text-xs text-[#756654]">
                Chế độ Casual · Tạo mã mời bạn bè vào bàn riêng.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <p className="text-xs font-medium text-[#756654]">Thời gian</p>
                <div className="grid grid-cols-2 gap-1.5">
                  {(
                    [
                      ['10_MIN', '10 phút'],
                      ['UNLIMITED', 'Tự do'],
                    ] as const
                  ).map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setRoomTime(value)}
                      className={[
                        'h-9 rounded-lg text-xs font-medium border transition-colors cursor-pointer',
                        roomTime === value
                          ? 'bg-[#E9DDC7] text-[#302820] border-[#A67C3D]/55'
                          : 'bg-transparent text-[#756654] border-[#76583A]/18 hover:text-[#302820]',
                      ].join(' ')}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <p className="text-xs font-medium text-[#756654]">Màu quân</p>
                <div className="grid grid-cols-3 gap-1">
                  {(
                    [
                      ['RED', 'Đỏ'],
                      ['BLACK', 'Đen'],
                      ['RANDOM', 'Ngẫu nhiên'],
                    ] as const
                  ).map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setHostColor(value)}
                      className={[
                        'h-9 rounded-lg text-[11px] font-medium border transition-colors cursor-pointer px-1',
                        hostColor === value
                          ? 'bg-[#E9DDC7] text-[#302820] border-[#B83A2F]/45'
                          : 'bg-transparent text-[#756654] border-[#76583A]/18 hover:text-[#302820]',
                      ].join(' ')}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {createdRoomCode ? (
              <div className="rounded-xl border border-[#76583A]/20 bg-[#E9DDC7]/75 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-xs text-[#756654]">Mã phòng của bạn</p>
                    <p className="text-xl font-bold tracking-[0.2em] text-[#302820] font-mono">
                      {createdRoomCode}
                    </p>
                  </div>
                  <Button size="sm" variant="outline" onClick={handleCopyCode}>
                    {copied ? <CheckIcon className="h-3.5 w-3.5" /> : <CopyIcon className="h-3.5 w-3.5" />}
                    {copied ? 'Đã chép' : 'Sao chép'}
                  </Button>
                </div>
                <Link to={`/game/${createdRoomCode}`} className="block">
                  <Button fullWidth size="sm">
                    Vào phòng #{createdRoomCode}
                  </Button>
                </Link>
              </div>
            ) : (
              <Button variant="secondary" fullWidth onClick={handleCreateRoom}>
                Tạo phòng riêng
              </Button>
            )}
          </div>

          <div className="border-t border-[#76583A]/15 pt-5 space-y-3">
            <h3 className="text-sm font-semibold text-[#302820]">Tham gia bằng mã</h3>
            <form onSubmit={handleJoinRoom} className="space-y-3" noValidate>
              <Input
                label="Mã phòng"
                placeholder="VD: XQ8K4M"
                value={joinCode}
                onChange={(e) => {
                  setJoinCode(e.target.value.toUpperCase());
                  if (joinError) setJoinError('');
                }}
                maxLength={8}
                error={joinError}
              />
              <Button type="submit" variant="outline" fullWidth>
                Vào phòng
              </Button>
            </form>
          </div>
        </section>
      </div>
    </div>
  );
}

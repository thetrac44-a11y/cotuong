import { Link } from 'react-router-dom';
import { Button } from '../../components/ui/Button';

const HALL_PRINCIPLES = [
  {
    index: '01',
    title: 'Thi đấu xếp hạng',
    description:
      'Ghép đối thủ cùng trình độ với hệ thống tính điểm Elo minh bạch và đồng hồ 10 phút tiêu chuẩn.',
  },
  {
    index: '02',
    title: 'Trò chuyện trực tiếp',
    description:
      'Kết nối giọng nói nhẹ nhàng ngay tại bàn cờ, chủ động bật tắt micro mà không làm gián đoạn thế cờ.',
  },
  {
    index: '03',
    title: 'Bàn riêng cùng bạn bè',
    description:
      'Mở phòng riêng bằng mã mời gọn nhẹ, tùy chọn thời gian và giữ trọn cảm giác ngồi đánh cờ đối diện.',
  },
] as const;

/** Quiet wooden mini-board vignette communicating Xiangqi immediately without dashboard clutter */
function XiangqiHallEmblem() {
  const line = '#76583A';
  return (
    <div className="w-full max-w-[320px] sm:max-w-[350px] mx-auto lg:mx-0">
      <div className="xiangqi-board-wood rounded-xl p-2.5 border border-[#76583A]/45">
        <svg
          viewBox="0 0 320 260"
          className="w-full h-auto block select-none"
          role="img"
          aria-label="Minh họa bàn cờ tướng với Tướng Đỏ và Tướng Đen qua Sở Hà Hán Giới"
        >
          {/* Outer frame */}
          <rect x="14" y="14" width="292" height="232" fill="none" stroke={line} strokeWidth="2" />
          <rect x="20" y="20" width="280" height="220" fill="none" stroke={line} strokeWidth="1.2" />

          {/* Grid lines around the river */}
          <line x1="20" y1="64" x2="300" y2="64" stroke={line} strokeWidth="1.1" />
          <line x1="20" y1="108" x2="300" y2="108" stroke={line} strokeWidth="1.2" />
          <line x1="20" y1="152" x2="300" y2="152" stroke={line} strokeWidth="1.2" />
          <line x1="20" y1="196" x2="300" y2="196" stroke={line} strokeWidth="1.1" />

          {[76, 132, 188, 244].map((x) => (
            <g key={x}>
              <line x1={x} y1="20" x2={x} y2="108" stroke={line} strokeWidth="1.1" />
              <line x1={x} y1="152" x2={x} y2="240" stroke={line} strokeWidth="1.1" />
            </g>
          ))}

          {/* Subtle center palace diagonals */}
          <line x1="132" y1="20" x2="188" y2="64" stroke={line} strokeWidth="1" opacity="0.7" />
          <line x1="188" y1="20" x2="132" y2="64" stroke={line} strokeWidth="1" opacity="0.7" />
          <line x1="132" y1="196" x2="188" y2="240" stroke={line} strokeWidth="1" opacity="0.7" />
          <line x1="188" y1="196" x2="132" y2="240" stroke={line} strokeWidth="1" opacity="0.7" />

          {/* River inscription */}
          <text
            x="104"
            y="131"
            textAnchor="middle"
            dominantBaseline="central"
            fill={line}
            opacity="0.72"
            fontSize="20"
            fontWeight="700"
            letterSpacing="8"
            style={{ fontFamily: 'var(--font-xiangqi)' }}
          >
            楚河
          </text>
          <text
            x="216"
            y="131"
            textAnchor="middle"
            dominantBaseline="central"
            fill={line}
            opacity="0.72"
            fontSize="20"
            fontWeight="700"
            letterSpacing="8"
            style={{ fontFamily: 'var(--font-xiangqi)' }}
          >
            漢界
          </text>

          {/* Black General */}
          <g transform="translate(160, 64)">
            <circle cx="1" cy="2" r="22" fill="rgba(48,40,32,0.22)" />
            <circle r="22" fill="#F7F0E2" stroke="#3C3228" strokeWidth="1.8" />
            <circle r="17.5" fill="none" stroke="#2D251E" strokeWidth="1.1" opacity="0.78" />
            <text
              y="1"
              textAnchor="middle"
              dominantBaseline="central"
              fill="#2D251E"
              fontSize="21"
              fontWeight="900"
              style={{ fontFamily: 'var(--font-xiangqi)' }}
            >
              將
            </text>
          </g>

          {/* Black Horse */}
          <g transform="translate(76, 108)">
            <circle cx="1" cy="2" r="19" fill="rgba(48,40,32,0.2)" />
            <circle r="19" fill="#F7F0E2" stroke="#3C3228" strokeWidth="1.6" />
            <circle r="15" fill="none" stroke="#2D251E" strokeWidth="1" opacity="0.75" />
            <text
              y="1"
              textAnchor="middle"
              dominantBaseline="central"
              fill="#2D251E"
              fontSize="18"
              fontWeight="900"
              style={{ fontFamily: 'var(--font-xiangqi)' }}
            >
              馬
            </text>
          </g>

          {/* Red Cannon */}
          <g transform="translate(244, 152)">
            <circle cx="1" cy="2" r="19" fill="rgba(48,40,32,0.2)" />
            <circle r="19" fill="#FBF5E9" stroke="#9E3127" strokeWidth="1.6" />
            <circle r="15" fill="none" stroke="#B83A2F" strokeWidth="1" opacity="0.75" />
            <text
              y="1"
              textAnchor="middle"
              dominantBaseline="central"
              fill="#B83A2F"
              fontSize="18"
              fontWeight="900"
              style={{ fontFamily: 'var(--font-xiangqi)' }}
            >
              炮
            </text>
          </g>

          {/* Red General */}
          <g transform="translate(160, 196)">
            <circle cx="1" cy="2" r="22" fill="rgba(48,40,32,0.22)" />
            <circle r="22" fill="#FBF5E9" stroke="#9E3127" strokeWidth="1.8" />
            <circle r="17.5" fill="none" stroke="#B83A2F" strokeWidth="1.1" opacity="0.78" />
            <text
              y="1"
              textAnchor="middle"
              dominantBaseline="central"
              fill="#B83A2F"
              fontSize="21"
              fontWeight="900"
              style={{ fontFamily: 'var(--font-xiangqi)' }}
            >
              帥
            </text>
          </g>
        </svg>
      </div>
    </div>
  );
}

export function HomePage() {
  return (
    <div className="space-y-10 sm:space-y-12 py-2 sm:py-5">
      {/* Unboxed editorial hero */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
        <div className="lg:col-span-7 space-y-5">
          <p className="text-xs font-medium uppercase tracking-[0.2em] text-[#A67C3D]">
            Cờ tướng · Thi đấu · Giao lưu
          </p>

          <h1
            className="text-4xl sm:text-5xl font-bold tracking-tight text-[#302820] leading-[1.12]"
            style={{ fontFamily: 'var(--font-serif)' }}
          >
            Xiangqi Social
          </h1>

          <p className="max-w-xl text-sm sm:text-base text-[#756654] leading-relaxed">
            Một kỳ đài trực tuyến thanh tĩnh để tìm đối thủ xứng tầm, mở bàn riêng cùng bạn bè và
            trò chuyện trực tiếp ngay trong từng ván cờ.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link to="/lobby">
              <Button size="lg">Bắt đầu chơi</Button>
            </Link>
            <Link to="/lobby">
              <Button variant="secondary" size="lg">
                Tạo phòng
              </Button>
            </Link>
            <Link
              to="/game"
              className="px-2 py-2 text-sm font-medium text-[#756654] hover:text-[#302820] transition-colors"
            >
              Vào bàn cờ mẫu →
            </Link>
          </div>
        </div>

        <div className="lg:col-span-5 flex justify-center lg:justify-end">
          <XiangqiHallEmblem />
        </div>
      </section>

      {/* Spacious, cardless feature strip separated only by hairline divider & whitespace */}
      <section className="border-t border-[#76583A]/18 pt-8 sm:pt-10">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-7 md:gap-10">
          {HALL_PRINCIPLES.map((item) => (
            <div key={item.index} className="space-y-2">
              <p className="text-xs font-semibold tracking-[0.16em] text-[#A67C3D]">
                {item.index}
              </p>
              <h2
                className="text-base sm:text-lg font-bold text-[#302820]"
                style={{ fontFamily: 'var(--font-serif)' }}
              >
                {item.title}
              </h2>
              <p className="text-sm text-[#756654] leading-relaxed">
                {item.description}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

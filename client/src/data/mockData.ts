export interface MockPlayer {
  id: string;
  username: string;
  displayName: string;
  avatarCode: string;
  avatarTone: 'crimson' | 'gold' | 'jade' | 'slate' | 'amber';
  elo: number;
  rankTitle: string;
  wins: number;
  losses: number;
  draws: number;
  totalGames: number;
  memberSince: string;
  online: boolean;
}

export interface MockMatchHistoryItem {
  id: string;
  opponentName: string;
  opponentElo: number;
  mode: 'RANKED' | 'CASUAL';
  playerColor: 'RED' | 'BLACK';
  result: 'WIN' | 'LOSS' | 'DRAW';
  reason: string;
  eloDelta: number | null;
  movesCount: number;
  playedAt: string;
}

export interface MockMoveEntry {
  turn: number;
  redMove: string;
  blackMove?: string;
}

export interface MockPresetAvatar {
  code: string;
  label: string;
  tone: MockPlayer['avatarTone'];
}

export const PRESET_AVATARS: MockPresetAvatar[] = [
  { code: '帥', label: 'Tướng Đỏ', tone: 'crimson' },
  { code: '將', label: 'Tướng Đen', tone: 'slate' },
  { code: '炮', label: 'Pháo Thủ', tone: 'gold' },
  { code: '傌', label: 'Mã Phi', tone: 'jade' },
  { code: '俥', label: 'Xa Thần', tone: 'amber' },
];

export const CURRENT_USER: MockPlayer = {
  id: 'usr-01',
  username: 'hoanganh_xq',
  displayName: 'Nguyễn Hoàng Anh',
  avatarCode: '帥',
  avatarTone: 'crimson',
  elo: 1280,
  rankTitle: 'Kỳ Thủ Bậc Trung',
  wins: 48,
  losses: 31,
  draws: 9,
  totalGames: 88,
  memberSince: '12/08/2026',
  online: true,
};

export const MOCK_OPPONENT: MockPlayer = {
  id: 'usr-02',
  username: 'minhquan_99',
  displayName: 'Trần Minh Quân',
  avatarCode: '將',
  avatarTone: 'slate',
  elo: 1315,
  rankTitle: 'Kỳ Thủ Bậc Trung',
  wins: 62,
  losses: 40,
  draws: 11,
  totalGames: 113,
  memberSince: '03/06/2026',
  online: true,
};

export const MOCK_MOVE_HISTORY: MockMoveEntry[] = [
  { turn: 1, redMove: 'P2-5', blackMove: 'M8.7' },
  { turn: 2, redMove: 'M2.3', blackMove: 'X9-8' },
  { turn: 3, redMove: 'X1-2', blackMove: 'P8-9' },
  { turn: 4, redMove: 'B7.1', blackMove: 'B7.1' },
  { turn: 5, redMove: 'M8.7', blackMove: 'M2.3' },
  { turn: 6, redMove: 'P8-6', blackMove: 'S4.5' },
  { turn: 7, redMove: 'X9-8', blackMove: 'T3.5' },
  { turn: 8, redMove: 'X2.6' },
];

export const MOCK_MATCH_HISTORY: MockMatchHistoryItem[] = [
  {
    id: 'gm-108',
    opponentName: 'Trần Minh Quân',
    opponentElo: 1315,
    mode: 'RANKED',
    playerColor: 'RED',
    result: 'WIN',
    reason: 'Chiếu bí',
    eloDelta: 18,
    movesCount: 42,
    playedAt: 'Hôm nay, 14:20',
  },
  {
    id: 'gm-107',
    opponentName: 'Lê Quốc Bảo',
    opponentElo: 1294,
    mode: 'RANKED',
    playerColor: 'BLACK',
    result: 'LOSS',
    reason: 'Hết giờ',
    eloDelta: -15,
    movesCount: 54,
    playedAt: 'Hôm nay, 11:05',
  },
  {
    id: 'gm-106',
    opponentName: 'Phạm Thu Hà',
    opponentElo: 1210,
    mode: 'CASUAL',
    playerColor: 'RED',
    result: 'WIN',
    reason: 'Đối thủ đầu hàng',
    eloDelta: null,
    movesCount: 31,
    playedAt: 'Hôm qua, 21:40',
  },
  {
    id: 'gm-105',
    opponentName: 'Võ Thành Đạt',
    opponentElo: 1268,
    mode: 'RANKED',
    playerColor: 'BLACK',
    result: 'DRAW',
    reason: 'Thỏa thuận hòa',
    eloDelta: -1,
    movesCount: 68,
    playedAt: 'Hôm qua, 19:12',
  },
  {
    id: 'gm-104',
    opponentName: 'Đặng Văn Khải',
    opponentElo: 1198,
    mode: 'RANKED',
    playerColor: 'RED',
    result: 'WIN',
    reason: 'Chiếu bí',
    eloDelta: 12,
    movesCount: 37,
    playedAt: '22/11/2026',
  },
  {
    id: 'gm-103',
    opponentName: 'Bùi Hải Đăng',
    opponentElo: 1340,
    mode: 'CASUAL',
    playerColor: 'BLACK',
    result: 'LOSS',
    reason: 'Chiếu bí',
    eloDelta: null,
    movesCount: 46,
    playedAt: '21/11/2026',
  },
];

export const MOCK_LEADERBOARD: MockPlayer[] = [
  {
    id: 'lb-01',
    username: 'kyvuong_hanoi',
    displayName: 'Đỗ Hoàng Kỳ',
    avatarCode: '俥',
    avatarTone: 'gold',
    elo: 1842,
    rankTitle: 'Đại Kỳ Thủ',
    wins: 194,
    losses: 42,
    draws: 18,
    totalGames: 254,
    memberSince: '01/01/2026',
    online: true,
  },
  {
    id: 'lb-02',
    username: 'phaodau_sg',
    displayName: 'Lý Gia Hưng',
    avatarCode: '炮',
    avatarTone: 'crimson',
    elo: 1795,
    rankTitle: 'Đại Kỳ Thủ',
    wins: 168,
    losses: 49,
    draws: 21,
    totalGames: 238,
    memberSince: '15/01/2026',
    online: true,
  },
  {
    id: 'lb-03',
    username: 'songma_danang',
    displayName: 'Nguyễn Tuấn Kiệt',
    avatarCode: '傌',
    avatarTone: 'jade',
    elo: 1730,
    rankTitle: 'Cao Thủ',
    wins: 141,
    losses: 53,
    draws: 15,
    totalGames: 209,
    memberSince: '04/02/2026',
    online: false,
  },
  {
    id: 'lb-04',
    username: 'tuongsi_hue',
    displayName: 'Trịnh Bảo Ngọc',
    avatarCode: '帥',
    avatarTone: 'amber',
    elo: 1658,
    rankTitle: 'Cao Thủ',
    wins: 118,
    losses: 51,
    draws: 14,
    totalGames: 183,
    memberSince: '19/02/2026',
    online: true,
  },
  {
    id: 'lb-05',
    username: 'xe_phien_nam',
    displayName: 'Phạm Hữu Phước',
    avatarCode: '將',
    avatarTone: 'slate',
    elo: 1584,
    rankTitle: 'Kỳ Thủ Bậc Cao',
    wins: 97,
    losses: 54,
    draws: 12,
    totalGames: 163,
    memberSince: '11/03/2026',
    online: false,
  },
  {
    id: 'lb-06',
    username: 'minhquan_99',
    displayName: 'Trần Minh Quân',
    avatarCode: '將',
    avatarTone: 'slate',
    elo: 1315,
    rankTitle: 'Kỳ Thủ Bậc Trung',
    wins: 62,
    losses: 40,
    draws: 11,
    totalGames: 113,
    memberSince: '03/06/2026',
    online: true,
  },
  CURRENT_USER,
  {
    id: 'lb-08',
    username: 'quocbao_ct',
    displayName: 'Lê Quốc Bảo',
    avatarCode: '炮',
    avatarTone: 'gold',
    elo: 1255,
    rankTitle: 'Kỳ Thủ Bậc Trung',
    wins: 44,
    losses: 37,
    draws: 8,
    totalGames: 89,
    memberSince: '25/07/2026',
    online: true,
  },
  {
    id: 'lb-09',
    username: 'thuha_xiangqi',
    displayName: 'Phạm Thu Hà',
    avatarCode: '傌',
    avatarTone: 'jade',
    elo: 1210,
    rankTitle: 'Kỳ Thủ Tập Sự',
    wins: 36,
    losses: 29,
    draws: 7,
    totalGames: 72,
    memberSince: '09/09/2026',
    online: false,
  },
  {
    id: 'lb-10',
    username: 'vankhai_qn',
    displayName: 'Đặng Văn Khải',
    avatarCode: '俥',
    avatarTone: 'amber',
    elo: 1164,
    rankTitle: 'Kỳ Thủ Tập Sự',
    wins: 28,
    losses: 31,
    draws: 5,
    totalGames: 64,
    memberSince: '18/10/2026',
    online: true,
  },
];

export const PLATFORM_HIGHLIGHTS = [
  { label: 'Kỳ thủ trực tuyến', value: '1.248' },
  { label: 'Trận đấu hôm nay', value: '3.920' },
  { label: 'Phòng voice đang mở', value: '186' },
] as const;

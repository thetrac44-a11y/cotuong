import { NavLink, useLocation } from 'react-router-dom';
import { AVATAR_PRESET_METADATA } from '@xiangqi-social/shared';
import { Avatar } from '../components/ui/Avatar';
import { Button } from '../components/ui/Button';
import {
  HomeIcon,
  SwordsIcon,
  TrophyIcon,
  UserIcon,
} from '../components/ui/Icons';
import { StateNotice } from '../components/ui/StateNotice';
import { useAuth } from '../features/auth/AuthContext';
import { vi } from '../locales/vi';

const NAV_ITEMS = [
  { to: '/', label: vi.nav.home, shortLabel: 'Trang chủ', icon: HomeIcon, end: true },
  { to: '/lobby', label: vi.nav.lobby, shortLabel: 'Sảnh chơi', icon: SwordsIcon, end: false },
  { to: '/leaderboard', label: vi.nav.leaderboard, shortLabel: 'Xếp hạng', icon: TrophyIcon, end: false },
  { to: '/profile', label: vi.nav.profile, shortLabel: 'Hồ sơ', icon: UserIcon, end: false },
] as const;

export function BrandMark() {
  return (
    <NavLink to="/" className="inline-flex items-center gap-2.5 group focus:outline-none">
      <span
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#B83A2F]/70 bg-[#FAF3E6] text-[#B83A2F] text-base font-black transition-colors group-hover:bg-[#B83A2F] group-hover:text-[#FAF3E6]"
        style={{ fontFamily: 'var(--font-xiangqi)' }}
      >
        帥
      </span>
      <span
        className="text-base sm:text-lg font-bold tracking-tight text-[#302820]"
        style={{ fontFamily: 'var(--font-serif)' }}
      >
        {vi.brand.name}
      </span>
    </NavLink>
  );
}

/**
 * Calm, editorial top navigation bar used outside the Game Room.
 * Renders auth state and accessible Logout action without adding route guards (M3B.4.1).
 */
export function TopNavigation() {
  const { pathname } = useLocation();
  const { user, isAuthenticated, isInitializing, isSubmitting, error, logout, clearError } = useAuth();
  const avatarMeta = user ? AVATAR_PRESET_METADATA[user.avatarPreset] : null;
  const showBannerError =
    !isInitializing && !isAuthenticated && error !== null && pathname !== '/login' && pathname !== '/register';

  return (
    <>
      <header className="sticky top-0 z-30 w-full border-b border-[#76583A]/15 bg-[#F3EBDD]/95 backdrop-blur-sm">
        <div className="mx-auto flex h-14 sm:h-16 max-w-5xl items-center justify-between gap-4 px-4 sm:px-6">
          <BrandMark />

          <nav className="hidden md:flex items-center gap-7" aria-label="Điều hướng chính">
            {NAV_ITEMS.map(({ to, label, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  [
                    'relative py-1 text-sm transition-colors',
                    isActive
                      ? 'font-semibold text-[#302820] after:absolute after:inset-x-0 after:-bottom-1 after:h-[1.5px] after:bg-[#B83A2F]'
                      : 'text-[#756654] hover:text-[#302820]',
                  ].join(' ')
                }
              >
                {label}
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-3 text-sm">
            {isInitializing ? (
              <span className="text-xs text-[#756654]" role="status" aria-live="polite">
                Đang kiểm tra phiên...
              </span>
            ) : isAuthenticated && user && avatarMeta ? (
              <>
                <NavLink
                  to="/profile"
                  className="inline-flex items-center gap-2 rounded-lg px-2 py-1 text-xs sm:text-sm text-[#302820] hover:bg-[#E9DDC7]/75 transition-colors max-w-[170px] sm:max-w-[220px]"
                >
                  <Avatar
                    code={avatarMeta.code}
                    tone={avatarMeta.tone}
                    size="sm"
                    label={user.displayName}
                  />
                  <span className="truncate font-medium">{user.displayName}</span>
                </NavLink>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => void logout()}
                  disabled={isSubmitting}
                  aria-busy={isSubmitting}
                >
                  {isSubmitting ? 'Đang đăng xuất...' : vi.nav.logout}
                </Button>
              </>
            ) : (
              <>
                <NavLink
                  to="/login"
                  className={({ isActive }) =>
                    isActive
                      ? 'font-semibold text-[#302820]'
                      : 'text-[#756654] hover:text-[#302820] transition-colors'
                  }
                >
                  {vi.nav.login}
                </NavLink>
                <NavLink
                  to="/register"
                  className="hidden sm:inline-flex items-center rounded-lg border border-[#76583A]/25 px-3 py-1.5 text-xs font-medium text-[#302820] hover:bg-[#E9DDC7] transition-colors"
                >
                  {vi.nav.register}
                </NavLink>
              </>
            )}
          </div>
        </div>
      </header>
      {showBannerError && error && (
        <div className="mx-auto w-full max-w-5xl px-4 sm:px-6 pt-3">
          <StateNotice
            tone="error"
            title="Thông báo phiên đăng nhập"
            description={error.message}
            action={
              <Button variant="ghost" size="sm" onClick={clearError}>
                Đóng
              </Button>
            }
          />
        </div>
      )}
    </>
  );
}

/** Clean mobile bottom tab bar used outside the Game Room */
export function MobileBottomNav() {
  return (
    <nav
      className="md:hidden fixed bottom-0 inset-x-0 z-30 border-t border-[#76583A]/15 bg-[#F3EBDD]/96 backdrop-blur-sm"
      aria-label="Điều hướng di động"
    >
      <div className="grid grid-cols-4 h-15 px-2">
        {NAV_ITEMS.map(({ to, shortLabel, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              [
                'flex flex-col items-center justify-center gap-1 text-[11px] transition-colors',
                isActive ? 'font-semibold text-[#B83A2F]' : 'text-[#756654]',
              ].join(' ')
            }
          >
            <Icon className="h-4.5 w-4.5" />
            <span className="truncate leading-none">{shortLabel}</span>
          </NavLink>
        ))}
      </div>
    </nav>
  );
}

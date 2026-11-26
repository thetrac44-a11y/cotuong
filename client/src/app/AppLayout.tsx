import { Outlet, useLocation } from 'react-router-dom';
import { MobileBottomNav, TopNavigation } from './Navigation';

export function AppLayout() {
  const { pathname } = useLocation();
  const isGameRoom = pathname === '/game' || pathname.startsWith('/game/');

  // Dedicated, immersive traditional Chinese chess game arena (no website sidebar or nav)
  if (isGameRoom) {
    return (
      <div className="relative min-h-dvh lg:h-dvh lg:overflow-hidden w-full bg-[#171512] text-[#F2EBDD] flex flex-col overflow-x-clip">
        {/* Subdued traditional shan-shui bamboo & mountain landscape background */}
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 bg-cover bg-center bg-no-repeat scale-[1.01] opacity-85"
          style={{ backgroundImage: "url('/assets/chess-hall-bg.jpg')" }}
        />
        {/* Soft dark/neutral muted overlay (#171512) keeping focus squarely on the wooden board */}
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 bg-gradient-to-b from-[#171512]/66 via-[#171512]/50 to-[#171512]/74"
        />

        <main className="relative z-10 flex-1 w-full max-w-[1680px] mx-auto px-3.5 sm:px-6 lg:px-6 xl:px-10 py-2.5 lg:py-2.5 flex flex-col lg:min-h-0 lg:overflow-hidden">
          <Outlet />
        </main>
      </div>
    );
  }

  // Calm editorial shell for Home, Lobby, Leaderboard, Profile, and Auth pages
  return (
    <div className="min-h-dvh w-full bg-[#F3EBDD] text-[#302820] flex flex-col overflow-x-clip">
      <TopNavigation />

      <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8 pb-22 md:pb-10">
        <Outlet />
      </main>

      <MobileBottomNav />
    </div>
  );
}

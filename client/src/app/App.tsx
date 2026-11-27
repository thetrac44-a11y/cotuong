import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '../features/auth/AuthContext';
import { LoginPage } from '../features/auth/LoginPage';
import { RegisterPage } from '../features/auth/RegisterPage';
import { GameRoomPage } from '../features/game/GameRoomPage';
import { HomePage } from '../features/home/HomePage';
import { LeaderboardPage } from '../features/leaderboard/LeaderboardPage';
import { LobbyPage } from '../features/lobby/LobbyPage';
import { ProfilePage } from '../features/profile/ProfilePage';
import { AppLayout } from './AppLayout';

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<AppLayout />}>
            <Route index element={<HomePage />} />
            <Route path="login" element={<LoginPage />} />
            <Route path="register" element={<RegisterPage />} />
            <Route path="lobby" element={<LobbyPage />} />
            <Route path="game" element={<GameRoomPage />} />
            <Route path="game/:roomId" element={<GameRoomPage />} />
            <Route path="profile" element={<ProfilePage />} />
            <Route path="leaderboard" element={<LeaderboardPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

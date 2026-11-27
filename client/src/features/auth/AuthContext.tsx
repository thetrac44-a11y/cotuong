import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import type {
  CurrentUserDto,
  LoginRequestInput,
  RegisterRequestInput,
  RegisterResponseDto,
} from '@xiangqi-social/shared';
import { getApiBaseUrl } from '../../config/env';
import { createApiClient } from '../../services/apiClient';
import { createAuthApi } from '../../services/authApi';
import { createAuthStore, type AuthState, type AuthStore } from './authStore';

export interface AuthContextValue extends AuthState {
  login(input: LoginRequestInput): Promise<CurrentUserDto>;
  register(input: RegisterRequestInput): Promise<RegisterResponseDto>;
  logout(): Promise<void>;
  clearError(): void;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

let defaultStoreSingleton: AuthStore | null = null;

function getDefaultAuthStore(): AuthStore {
  if (!defaultStoreSingleton) {
    const apiClient = createApiClient({ baseUrl: getApiBaseUrl() });
    const authApi = createAuthApi(apiClient);
    defaultStoreSingleton = createAuthStore(authApi);
  }
  return defaultStoreSingleton;
}

export interface AuthProviderProps {
  readonly children: ReactNode;
  readonly store?: AuthStore;
  readonly autoRestore?: boolean;
}

export function AuthProvider({
  children,
  store,
  autoRestore = true,
}: AuthProviderProps) {
  const activeStore = useMemo(() => store ?? getDefaultAuthStore(), [store]);

  const snapshot = useSyncExternalStore(
    activeStore.subscribe,
    activeStore.getState,
    activeStore.getState
  );

  useEffect(() => {
    if (!autoRestore) return;
    void activeStore.restoreSession();
  }, [activeStore, autoRestore]);

  const value = useMemo<AuthContextValue>(
    () => ({
      ...snapshot,
      login: activeStore.login,
      register: activeStore.register,
      logout: activeStore.logout,
      clearError: activeStore.clearError,
    }),
    [snapshot, activeStore]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

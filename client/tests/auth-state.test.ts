import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  ERROR_CODES,
  type CurrentUserDto,
  type RegisterResponseDto,
} from '@xiangqi-social/shared';
import { createAuthStore } from '../src/features/auth/authStore.ts';
import { ApiClientError } from '../src/services/apiClient.ts';
import type { AuthApi } from '../src/services/authApi.ts';

const SAMPLE_USER: CurrentUserDto = {
  id: '11111111-1111-4111-8111-111111111111',
  username: 'HoangAnh_XQ',
  displayName: 'Nguyễn Hoàng Anh',
  avatarPreset: 'red_general',
  avatarUrl: null,
  createdAt: '2026-11-27T00:00:00.000Z',
  playerStats: {
    elo: 1120,
    wins: 5,
    losses: 2,
    draws: 1,
    totalGames: 8,
  },
};

const SAMPLE_REGISTER_RESPONSE: RegisterResponseDto = {
  user: {
    id: SAMPLE_USER.id,
    username: SAMPLE_USER.username,
    displayName: SAMPLE_USER.username,
    email: 'hoanganh@example.com',
    avatarPreset: 'red_general',
    avatarUrl: null,
    createdAt: SAMPLE_USER.createdAt,
    updatedAt: SAMPLE_USER.createdAt,
    stats: { elo: 1000, wins: 0, losses: 0, draws: 0, totalGames: 0 },
  },
};

function createStubAuthApi(overrides: Partial<AuthApi> = {}): AuthApi {
  return {
    register: async () => SAMPLE_REGISTER_RESPONSE,
    login: async () => ({
      accessToken: 'in-memory-access-jwt',
      expiresInSeconds: 900,
      user: SAMPLE_REGISTER_RESPONSE.user,
    }),
    refresh: async () => ({
      accessToken: 'restored-access-jwt',
      expiresInSeconds: 900,
    }),
    logout: async () => ({
      success: true,
      message: 'Đăng xuất thành công.',
    }),
    getCurrentUser: async () => SAMPLE_USER,
    ...overrides,
  };
}

describe('M3B.4.1 — Centralized AuthStore & Session Restoration', () => {
  it('starts in initial loading state and restores session via refresh -> /api/users/me (single-flight safe)', async () => {
    let refreshCalls = 0;
    let receivedToken = '';

    const store = createAuthStore(
      createStubAuthApi({
        refresh: async () => {
          refreshCalls += 1;
          await new Promise((r) => setTimeout(r, 15));
          return { accessToken: 'restored-jwt-1', expiresInSeconds: 900 };
        },
        getCurrentUser: async (token) => {
          receivedToken = token;
          return SAMPLE_USER;
        },
      })
    );

    // Initial state before restore finishes
    const initial = store.getState();
    assert.equal(initial.isInitializing, true);
    assert.equal(initial.isLoading, true);
    assert.equal(initial.isAuthenticated, false);
    assert.equal(initial.user, null);
    assert.equal(initial.accessToken, null);

    // Concurrent calls (simulating React StrictMode double-mount) must invoke refresh AT MOST ONCE
    await Promise.all([store.restoreSession(), store.restoreSession(), store.restoreSession()]);
    await store.restoreSession(); // Post-init call must also be a no-op

    assert.equal(refreshCalls, 1, 'restoreSession must be single-flight and never loop');
    assert.equal(receivedToken, 'restored-jwt-1');

    const restored = store.getState();
    assert.equal(restored.isInitializing, false);
    assert.equal(restored.isLoading, false);
    assert.equal(restored.isAuthenticated, true);
    assert.equal(restored.accessToken, 'restored-jwt-1');
    assert.deepEqual(restored.user, SAMPLE_USER);
    assert.equal(restored.error, null);
  });

  it('initializes cleanly as logged out without fatal error when refresh returns 401 AUTH_004', async () => {
    let meCalled = false;
    const store = createAuthStore(
      createStubAuthApi({
        refresh: async () => {
          throw new ApiClientError({
            status: 401,
            code: ERROR_CODES.AUTH_004,
            message: 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.',
            kind: 'api',
          });
        },
        getCurrentUser: async () => {
          meCalled = true;
          return SAMPLE_USER;
        },
      })
    );

    await store.restoreSession();

    assert.equal(meCalled, false);
    const state = store.getState();
    assert.equal(state.isInitializing, false);
    assert.equal(state.isAuthenticated, false);
    assert.equal(state.user, null);
    assert.equal(state.accessToken, null);
    assert.equal(state.error, null, 'Expected unauthenticated 401 must not produce a fatal UI error');
  });

  it('handles unexpected network/5xx failure during session restoration gracefully without authenticating', async () => {
    const store = createAuthStore(
      createStubAuthApi({
        refresh: async () => {
          throw new ApiClientError({
            status: 0,
            code: ERROR_CODES.NETWORK_001,
            message: 'Network down',
            kind: 'network',
          });
        },
      })
    );

    await store.restoreSession();

    const state = store.getState();
    assert.equal(state.isInitializing, false);
    assert.equal(state.isAuthenticated, false);
    assert.equal(state.user, null);
    assert.equal(state.accessToken, null);
    assert.equal(state.error?.code, ERROR_CODES.NETWORK_001);
  });

  it('logs in by storing accessToken in memory, fetching GET /api/users/me, and handles login failure cleanly', async () => {
    const callOrder: string[] = [];
    const store = createAuthStore(
      createStubAuthApi({
        login: async () => {
          callOrder.push('login');
          return {
            accessToken: 'login-jwt-abc',
            expiresInSeconds: 900,
            user: SAMPLE_REGISTER_RESPONSE.user,
          };
        },
        getCurrentUser: async (token) => {
          callOrder.push(`me:${token}`);
          return SAMPLE_USER;
        },
      })
    );

    const user = await store.login({ email: 'hoanganh@example.com', password: 'Password123' });
    assert.deepEqual(callOrder, ['login', 'me:login-jwt-abc']);
    assert.deepEqual(user, SAMPLE_USER);
    assert.equal(store.getState().isAuthenticated, true);
    assert.equal(store.getState().accessToken, 'login-jwt-abc');
    assert.deepEqual(store.getState().user, SAMPLE_USER);

    // Failed login clears state and stores generic AUTH_001 error
    const failingStore = createAuthStore(
      createStubAuthApi({
        login: async () => {
          throw new ApiClientError({
            status: 401,
            code: ERROR_CODES.AUTH_001,
            message: 'Email hoặc mật khẩu không chính xác.',
            kind: 'api',
          });
        },
      })
    );

    await assert.rejects(() =>
      failingStore.login({ email: 'hoanganh@example.com', password: 'WrongPassword' })
    );
    assert.equal(failingStore.getState().isAuthenticated, false);
    assert.equal(failingStore.getState().accessToken, null);
    assert.equal(failingStore.getState().error?.code, ERROR_CODES.AUTH_001);
  });

  it('registers account without auto-logging in and maps duplicate registration failures cleanly', async () => {
    const store = createAuthStore(createStubAuthApi());
    const result = await store.register({
      username: 'HoangAnh_XQ',
      email: 'hoanganh@example.com',
      password: 'Password123',
    });

    assert.equal(result.user.username, 'HoangAnh_XQ');
    assert.equal(store.getState().isAuthenticated, false, 'Registration must not auto-authenticate');
    assert.equal(store.getState().accessToken, null);
    assert.equal(store.getState().user, null);

    const dupStore = createAuthStore(
      createStubAuthApi({
        register: async () => {
          throw new ApiClientError({
            status: 409,
            code: ERROR_CODES.AUTH_002,
            message: 'Email đã được sử dụng.',
            kind: 'api',
          });
        },
      })
    );

    await assert.rejects(() =>
      dupStore.register({
        username: 'AnotherUser',
        email: 'hoanganh@example.com',
        password: 'Password123',
      })
    );
    assert.equal(dupStore.getState().isAuthenticated, false);
    assert.equal(dupStore.getState().error?.code, ERROR_CODES.AUTH_002);
  });

  it('clears in-memory auth state on successful logout AND even when logout API fails', async () => {
    // Successful logout
    let logoutCalled = 0;
    const store = createAuthStore(
      createStubAuthApi({
        logout: async () => {
          logoutCalled += 1;
          return { success: true, message: 'Đăng xuất thành công.' };
        },
      })
    );

    await store.login({ email: 'hoanganh@example.com', password: 'Password123' });
    assert.equal(store.getState().isAuthenticated, true);

    await store.logout();
    assert.equal(logoutCalled, 1);
    assert.equal(store.getState().isAuthenticated, false);
    assert.equal(store.getState().user, null);
    assert.equal(store.getState().accessToken, null);
    assert.equal(store.getState().error, null);

    // Failed logout still clears user + accessToken so UI never stays falsely authenticated
    const failingLogoutStore = createAuthStore(
      createStubAuthApi({
        logout: async () => {
          throw new ApiClientError({
            status: 0,
            code: ERROR_CODES.NETWORK_001,
            message: 'Offline',
            kind: 'network',
          });
        },
      })
    );

    await failingLogoutStore.login({ email: 'hoanganh@example.com', password: 'Password123' });
    assert.equal(failingLogoutStore.getState().isAuthenticated, true);

    await failingLogoutStore.logout();
    assert.equal(failingLogoutStore.getState().isAuthenticated, false);
    assert.equal(failingLogoutStore.getState().user, null);
    assert.equal(failingLogoutStore.getState().accessToken, null);
    assert.equal(failingLogoutStore.getState().error?.code, ERROR_CODES.NETWORK_001);
  });

  it('never exposes refresh tokens or uses browser persistent storage / document.cookie in auth modules', async () => {
    const store = createAuthStore(createStubAuthApi());
    await store.login({ email: 'hoanganh@example.com', password: 'Password123' });
    const stateKeys = Object.keys(store.getState());
    assert.equal(stateKeys.includes('refreshToken'), false);

    const currentDir = path.dirname(fileURLToPath(import.meta.url));
    const authFiles = [
      '../src/services/apiClient.ts',
      '../src/services/authApi.ts',
      '../src/features/auth/authStore.ts',
      '../src/features/auth/AuthContext.tsx',
      '../src/features/auth/LoginPage.tsx',
      '../src/features/auth/RegisterPage.tsx',
    ];

    for (const rel of authFiles) {
      const rawSource = readFileSync(path.resolve(currentDir, rel), 'utf8');
      const codeOnly = rawSource
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/\/\/.*$/gm, '');
      assert.equal(codeOnly.includes('localStorage'), false, `${rel} must not use localStorage`);
      assert.equal(codeOnly.includes('sessionStorage'), false, `${rel} must not use sessionStorage`);
      assert.equal(codeOnly.includes('indexedDB'), false, `${rel} must not use indexedDB`);
      assert.equal(codeOnly.includes('document.cookie'), false, `${rel} must not access document.cookie`);
    }
  });
});

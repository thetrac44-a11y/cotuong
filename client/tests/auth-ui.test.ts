import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ERROR_CODES, type CurrentUserDto } from '@xiangqi-social/shared';
import {
  submitLoginForm,
  submitRegisterForm,
} from '../src/features/auth/authFormControllers.ts';
import { createAuthStore } from '../src/features/auth/authStore.ts';
import {
  validateLoginForm,
  validateRegisterForm,
} from '../src/features/auth/authValidation.ts';
import { ApiClientError } from '../src/services/apiClient.ts';

const MOCK_USER: CurrentUserDto = {
  id: '22222222-2222-4222-8222-222222222222',
  username: 'KyThu_Test',
  displayName: 'KyThu_Test',
  avatarPreset: 'red_general',
  avatarUrl: null,
  createdAt: '2026-11-27T00:00:00.000Z',
  playerStats: { elo: 1000, wins: 0, losses: 0, draws: 0, totalGames: 0 },
};

describe('M3B.4.1 — Login, Registration & Logout UI Logic', () => {
  it('validates login form against shared loginRequestSchema without trimming password', () => {
    const invalid = validateLoginForm({ email: 'invalid-email', password: '' });
    assert.equal(invalid.ok, false);
    if (!invalid.ok) {
      assert.ok(invalid.fieldErrors.email);
      assert.ok(invalid.fieldErrors.password);
    }

    const valid = validateLoginForm({
      email: '  Player@Example.COM  ',
      password: '  keepSpaces  ',
    });
    assert.equal(valid.ok, true);
    if (valid.ok) {
      assert.equal(valid.data.email, 'player@example.com');
      assert.equal(valid.data.password, '  keepSpaces  ');
    }
  });

  it('prevents duplicate login submissions while busy and maps AUTH_001 error cleanly', async () => {
    let calls = 0;
    const blocked = await submitLoginForm({
      email: 'player@example.com',
      password: 'Password123',
      isBusy: true,
      onLogin: async () => {
        calls += 1;
      },
    });
    assert.equal(blocked.ok, false);
    assert.equal(calls, 0, 'Duplicate submit while busy must be ignored');

    const failed = await submitLoginForm({
      email: 'player@example.com',
      password: 'WrongPassword',
      isBusy: false,
      onLogin: async () => {
        calls += 1;
        throw new ApiClientError({
          status: 401,
          code: ERROR_CODES.AUTH_001,
          message: 'Email hoặc mật khẩu không chính xác.',
          kind: 'api',
        });
      },
    });
    assert.equal(calls, 1);
    assert.equal(failed.ok, false);
    assert.equal(failed.formError, 'Email hoặc mật khẩu không chính xác.');

    const succeeded = await submitLoginForm({
      email: '  PLAYER@EXAMPLE.COM ',
      password: 'Password123',
      isBusy: false,
      onLogin: async (input) => {
        assert.equal(input.email, 'player@example.com');
        return MOCK_USER;
      },
    });
    assert.equal(succeeded.ok, true);
    assert.equal(succeeded.formError, null);
  });

  it('validates registration form strictly per shared Zod contract (username 3..20, normalized email, untrimmed password 8..128)', () => {
    const bad = validateRegisterForm({
      username: 'ab',
      email: 'bad-email',
      password: '1234567',
      confirmPassword: 'different',
    });
    assert.equal(bad.ok, false);
    if (!bad.ok) {
      assert.ok(bad.fieldErrors.username);
      assert.ok(bad.fieldErrors.email);
      assert.ok(bad.fieldErrors.password);
      assert.ok(bad.fieldErrors.confirmPassword);
    }

    const tooLongPassword = validateRegisterForm({
      username: 'Valid_User1',
      email: 'ok@example.com',
      password: 'p'.repeat(129),
      confirmPassword: 'p'.repeat(129),
    });
    assert.equal(tooLongPassword.ok, false);

    // Password with leading/trailing spaces must NOT be trimmed (10 chars total -> valid)
    const untrimmedPass = validateRegisterForm({
      username: '  KyThu_2026  ',
      email: '  KyThu.2026@Example.COM  ',
      password: '  123456  ',
      confirmPassword: '  123456  ',
    });
    assert.equal(untrimmedPass.ok, true);
    if (untrimmedPass.ok) {
      assert.equal(untrimmedPass.data.username, 'KyThu_2026');
      assert.equal(untrimmedPass.data.email, 'kythu.2026@example.com');
      assert.equal(untrimmedPass.data.password, '  123456  ');
    }
  });

  it('prevents duplicate registration submissions and maps AUTH_002 / AUTH_003 duplicate errors to fields', async () => {
    let calls = 0;
    const blocked = await submitRegisterForm({
      username: 'KyThu_01',
      email: 'a@example.com',
      password: 'Password123',
      confirmPassword: 'Password123',
      isBusy: true,
      onRegister: async () => {
        calls += 1;
        return { user: { username: 'KyThu_01' } };
      },
    });
    assert.equal(blocked.ok, false);
    assert.equal(calls, 0);

    const dupEmail = await submitRegisterForm({
      username: 'KyThu_01',
      email: 'dup@example.com',
      password: 'Password123',
      confirmPassword: 'Password123',
      isBusy: false,
      onRegister: async () => {
        throw new ApiClientError({
          status: 409,
          code: ERROR_CODES.AUTH_002,
          message: 'Email đã được sử dụng.',
          kind: 'api',
        });
      },
    });
    assert.equal(dupEmail.ok, false);
    assert.equal(dupEmail.fieldErrors.email, 'Email này đã được đăng ký.');
    assert.equal(dupEmail.formError, 'Email này đã được đăng ký.');

    const dupUsername = await submitRegisterForm({
      username: 'KyThu_01',
      email: 'fresh@example.com',
      password: 'Password123',
      confirmPassword: 'Password123',
      isBusy: false,
      onRegister: async () => {
        throw new ApiClientError({
          status: 409,
          code: ERROR_CODES.AUTH_003,
          message: 'Tên tài khoản đã tồn tại.',
          kind: 'api',
        });
      },
    });
    assert.equal(dupUsername.ok, false);
    assert.equal(dupUsername.fieldErrors.username, 'Tên tài khoản này đã tồn tại.');
    assert.equal(dupUsername.formError, 'Tên tài khoản này đã tồn tại.');

    const created = await submitRegisterForm({
      username: 'KyThu_01',
      email: 'fresh@example.com',
      password: 'Password123',
      confirmPassword: 'Password123',
      isBusy: false,
      onRegister: async () => ({ user: { username: 'KyThu_01' } }),
    });
    assert.equal(created.ok, true);
    assert.equal(created.registeredUsername, 'KyThu_01');
  });

  it('tracks loading/disabled state during logout interaction and ignores duplicate clicks while pending', async () => {
    let resolveLogout: (() => void) | null = null;
    let logoutCalls = 0;

    const store = createAuthStore({
      register: async () => {
        throw new Error('unused');
      },
      login: async () => ({
        accessToken: 'jwt-1',
        expiresInSeconds: 900,
        user: {
          ...MOCK_USER,
          email: 'a@example.com',
          updatedAt: MOCK_USER.createdAt,
          stats: MOCK_USER.playerStats,
        },
      }),
      refresh: async () => ({ accessToken: 'jwt-1', expiresInSeconds: 900 }),
      getCurrentUser: async () => MOCK_USER,
      logout: () =>
        new Promise((resolve) => {
          logoutCalls += 1;
          resolveLogout = () => resolve({ success: true, message: 'Đăng xuất thành công.' });
        }),
    });

    await store.login({ email: 'a@example.com', password: 'Password123' });
    assert.equal(store.getState().isAuthenticated, true);

    const firstLogout = store.logout();
    assert.equal(store.getState().isSubmitting, true, 'Logout button must enter loading/disabled state');
    assert.equal(store.getState().isLoading, true);

    // Duplicate click while pending must be ignored
    const secondLogout = store.logout();
    assert.equal(logoutCalls, 1);

    resolveLogout!();
    await Promise.all([firstLogout, secondLogout]);

    assert.equal(store.getState().isSubmitting, false);
    assert.equal(store.getState().isAuthenticated, false);
    assert.equal(store.getState().user, null);
    assert.equal(store.getState().accessToken, null);
  });
});

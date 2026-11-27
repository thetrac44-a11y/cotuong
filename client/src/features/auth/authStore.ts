import {
  ERROR_CODES,
  type CurrentUserDto,
  type LoginRequestInput,
  type RegisterRequestInput,
  type RegisterResponseDto,
} from '@xiangqi-social/shared';
import { ApiClientError } from '../../services/apiClient.ts';
import type { AuthApi } from '../../services/authApi.ts';
import { mapAuthApiError, type AuthErrorInfo } from './authValidation.ts';

export interface AuthState {
  readonly user: CurrentUserDto | null;
  readonly accessToken: string | null;
  readonly isInitializing: boolean;
  readonly isSubmitting: boolean;
  readonly isLoading: boolean;
  readonly isAuthenticated: boolean;
  readonly error: AuthErrorInfo | null;
}

export type AuthStateListener = () => void;

export interface AuthStore {
  getState(): AuthState;
  subscribe(listener: AuthStateListener): () => void;
  restoreSession(): Promise<void>;
  login(input: LoginRequestInput): Promise<CurrentUserDto>;
  register(input: RegisterRequestInput): Promise<RegisterResponseDto>;
  logout(): Promise<void>;
  clearError(): void;
}

function buildState(base: {
  readonly user: CurrentUserDto | null;
  readonly accessToken: string | null;
  readonly isInitializing: boolean;
  readonly isSubmitting: boolean;
  readonly error: AuthErrorInfo | null;
}): AuthState {
  return {
    user: base.user,
    accessToken: base.accessToken,
    isInitializing: base.isInitializing,
    isSubmitting: base.isSubmitting,
    isLoading: base.isInitializing || base.isSubmitting,
    isAuthenticated: base.user !== null && base.accessToken !== null,
    error: base.error,
  };
}

/**
 * Centralized, framework-agnostic authentication store (M3B.4.1).
 * - Keeps accessToken strictly in JS memory (never localStorage/sessionStorage/IndexedDB).
 * - Never reads, writes, or holds refresh tokens (exclusively HttpOnly cookie managed by backend).
 * - Guarantees single-flight session restoration (safe under React StrictMode double-effects).
 */
export function createAuthStore(authApi: AuthApi): AuthStore {
  let state: AuthState = buildState({
    user: null,
    accessToken: null,
    isInitializing: true,
    isSubmitting: false,
    error: null,
  });

  const listeners = new Set<AuthStateListener>();
  let restorePromise: Promise<void> | null = null;
  let hasRestoredOnce = false;

  const emit = (next: AuthState) => {
    state = next;
    for (const listener of listeners) {
      listener();
    }
  };

  return {
    getState(): AuthState {
      return state;
    },

    subscribe(listener: AuthStateListener): () => void {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },

    clearError(): void {
      if (state.error === null) return;
      emit(
        buildState({
          user: state.user,
          accessToken: state.accessToken,
          isInitializing: state.isInitializing,
          isSubmitting: state.isSubmitting,
          error: null,
        })
      );
    },

    restoreSession(): Promise<void> {
      if (hasRestoredOnce) {
        return Promise.resolve();
      }
      if (restorePromise) {
        return restorePromise;
      }

      emit(
        buildState({
          user: null,
          accessToken: null,
          isInitializing: true,
          isSubmitting: state.isSubmitting,
          error: null,
        })
      );

      restorePromise = (async () => {
        try {
          const refreshed = await authApi.refresh();
          const currentUser = await authApi.getCurrentUser(refreshed.accessToken);
          emit(
            buildState({
              user: currentUser,
              accessToken: refreshed.accessToken,
              isInitializing: false,
              isSubmitting: false,
              error: null,
            })
          );
        } catch (error) {
          // Expected unauthenticated / expired / revoked session -> cleanly logged out without fatal error
          const isExpectedUnauthenticated =
            error instanceof ApiClientError &&
            error.kind === 'api' &&
            (error.status === 401 || error.code === ERROR_CODES.AUTH_004);

          emit(
            buildState({
              user: null,
              accessToken: null,
              isInitializing: false,
              isSubmitting: false,
              error: isExpectedUnauthenticated ? null : mapAuthApiError(error),
            })
          );
        } finally {
          hasRestoredOnce = true;
          restorePromise = null;
        }
      })();

      return restorePromise;
    },

    async login(input: LoginRequestInput): Promise<CurrentUserDto> {
      if (state.isSubmitting) {
        throw new ApiClientError({
          status: 409,
          code: ERROR_CODES.VALIDATION_001,
          message: 'Yêu cầu đăng nhập đang được xử lý.',
          kind: 'api',
        });
      }

      emit(
        buildState({
          user: state.user,
          accessToken: state.accessToken,
          isInitializing: false,
          isSubmitting: true,
          error: null,
        })
      );

      try {
        const loginResult = await authApi.login(input);
        const currentUser = await authApi.getCurrentUser(loginResult.accessToken);

        hasRestoredOnce = true;
        emit(
          buildState({
            user: currentUser,
            accessToken: loginResult.accessToken,
            isInitializing: false,
            isSubmitting: false,
            error: null,
          })
        );
        return currentUser;
      } catch (error) {
        const mapped = mapAuthApiError(error);
        emit(
          buildState({
            user: null,
            accessToken: null,
            isInitializing: false,
            isSubmitting: false,
            error: mapped,
          })
        );
        throw error;
      }
    },

    async register(input: RegisterRequestInput): Promise<RegisterResponseDto> {
      if (state.isSubmitting) {
        throw new ApiClientError({
          status: 409,
          code: ERROR_CODES.VALIDATION_001,
          message: 'Yêu cầu đăng ký đang được xử lý.',
          kind: 'api',
        });
      }

      emit(
        buildState({
          user: state.user,
          accessToken: state.accessToken,
          isInitializing: state.isInitializing,
          isSubmitting: true,
          error: null,
        })
      );

      try {
        // Backend POST /api/auth/register creates the account without issuing session tokens
        const registered = await authApi.register(input);
        emit(
          buildState({
            user: state.user,
            accessToken: state.accessToken,
            isInitializing: state.isInitializing,
            isSubmitting: false,
            error: null,
          })
        );
        return registered;
      } catch (error) {
        const mapped = mapAuthApiError(error);
        emit(
          buildState({
            user: state.user,
            accessToken: state.accessToken,
            isInitializing: state.isInitializing,
            isSubmitting: false,
            error: mapped,
          })
        );
        throw error;
      }
    },

    async logout(): Promise<void> {
      if (state.isSubmitting) {
        return;
      }

      emit(
        buildState({
          user: state.user,
          accessToken: state.accessToken,
          isInitializing: false,
          isSubmitting: true,
          error: null,
        })
      );

      let logoutError: AuthErrorInfo | null = null;
      try {
        await authApi.logout();
      } catch (error) {
        logoutError = mapAuthApiError(error);
      } finally {
        // Always clear in-memory credentials so the UI never stays falsely authenticated
        hasRestoredOnce = true;
        emit(
          buildState({
            user: null,
            accessToken: null,
            isInitializing: false,
            isSubmitting: false,
            error: logoutError,
          })
        );
      }
    },
  };
}

import type {
  CurrentUserDto,
  LoginRequestInput,
  LoginResponseDto,
  LogoutResponseDto,
  RefreshResponseDto,
  RegisterRequestInput,
  RegisterResponseDto,
} from '@xiangqi-social/shared';
import type { ApiClient } from './apiClient.ts';

export interface AuthApi {
  register(input: RegisterRequestInput): Promise<RegisterResponseDto>;
  login(input: LoginRequestInput): Promise<LoginResponseDto>;
  refresh(): Promise<RefreshResponseDto>;
  logout(): Promise<LogoutResponseDto>;
  getCurrentUser(accessToken: string): Promise<CurrentUserDto>;
}

/**
 * Typed authentication API module strictly aligned with M3B.1–M3B.3.1 backend contracts.
 * Refresh tokens remain exclusively in backend-managed HttpOnly cookies.
 */
export function createAuthApi(apiClient: ApiClient): AuthApi {
  return {
    register(input: RegisterRequestInput): Promise<RegisterResponseDto> {
      return apiClient.request<RegisterResponseDto>('/api/auth/register', {
        method: 'POST',
        body: input,
      });
    },

    login(input: LoginRequestInput): Promise<LoginResponseDto> {
      return apiClient.request<LoginResponseDto>('/api/auth/login', {
        method: 'POST',
        body: input,
        withCredentials: true,
      });
    },

    refresh(): Promise<RefreshResponseDto> {
      return apiClient.request<RefreshResponseDto>('/api/auth/refresh', {
        method: 'POST',
        withCredentials: true,
      });
    },

    logout(): Promise<LogoutResponseDto> {
      return apiClient.request<LogoutResponseDto>('/api/auth/logout', {
        method: 'POST',
        withCredentials: true,
      });
    },

    getCurrentUser(accessToken: string): Promise<CurrentUserDto> {
      return apiClient.request<CurrentUserDto>('/api/users/me', {
        method: 'GET',
        accessToken,
      });
    },
  };
}

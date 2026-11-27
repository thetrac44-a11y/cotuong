import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ERROR_CODES } from '@xiangqi-social/shared';
import { FrontendEnvError, resolveApiBaseUrl } from '../src/config/env.ts';
import { ApiClientError, createApiClient } from '../src/services/apiClient.ts';
import { createAuthApi } from '../src/services/authApi.ts';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('M3B.4.1 — Frontend API Base URL & Typed API Client', () => {
  it('validates VITE_API_BASE_URL strictly without falling back to hardcoded localhost', () => {
    assert.equal(resolveApiBaseUrl('https://api.xiangqisocial.vn///'), 'https://api.xiangqisocial.vn');
    assert.equal(resolveApiBaseUrl('http://localhost:4000/'), 'http://localhost:4000');
    assert.equal(resolveApiBaseUrl(''), '');
    assert.throws(() => resolveApiBaseUrl(undefined), FrontendEnvError);
    assert.throws(() => resolveApiBaseUrl('ftp://invalid.example'), FrontendEnvError);
    assert.throws(() => resolveApiBaseUrl('not-a-url'), FrontendEnvError);
  });

  it('handles successful JSON responses and attaches Authorization header when provided', async () => {
    let capturedUrl = '';
    let capturedInit: RequestInit | undefined;

    const client = createApiClient({
      baseUrl: 'https://api.example.com/',
      fetchImpl: async (input, init) => {
        capturedUrl = String(input);
        capturedInit = init;
        return jsonResponse({ id: 'u1', username: 'KyThu01' }, 200);
      },
    });

    const data = await client.request<{ id: string; username: string }>('/api/users/me', {
      method: 'GET',
      accessToken: 'jwt-access-token-sample',
    });

    assert.equal(capturedUrl, 'https://api.example.com/api/users/me');
    assert.equal(capturedInit?.method, 'GET');
    assert.equal(capturedInit?.credentials, 'same-origin');
    const headers = capturedInit?.headers as Record<string, string>;
    assert.equal(headers.Authorization, 'Bearer jwt-access-token-sample');
    assert.equal(headers.Accept, 'application/json');
    assert.deepEqual(data, { id: 'u1', username: 'KyThu01' });
  });

  it('parses backend validation errors (400) with field details consistently', async () => {
    const client = createApiClient({
      baseUrl: 'https://api.example.com',
      fetchImpl: async () =>
        jsonResponse(
          {
            code: ERROR_CODES.VALIDATION_001,
            message: 'Dữ liệu đăng ký không hợp lệ.',
            details: {
              email: ['Invalid email format'],
              password: ['Password must be at least 8 characters'],
            },
          },
          400
        ),
    });

    await assert.rejects(
      () => client.request('/api/auth/register', { method: 'POST', body: { email: 'bad' } }),
      (err: unknown) =>
        err instanceof ApiClientError &&
        err.status === 400 &&
        err.code === ERROR_CODES.VALIDATION_001 &&
        err.kind === 'api' &&
        err.details?.email?.[0] === 'Invalid email format'
    );
  });

  it('parses authentication errors (401 AUTH_001 / AUTH_004 and 409 AUTH_002 / AUTH_003)', async () => {
    const authFailClient = createApiClient({
      baseUrl: 'https://api.example.com',
      fetchImpl: async () =>
        jsonResponse(
          { code: ERROR_CODES.AUTH_001, message: 'Email hoặc mật khẩu không chính xác.' },
          401
        ),
    });

    await assert.rejects(
      () => authFailClient.request('/api/auth/login', { method: 'POST', body: {} }),
      (err: unknown) =>
        err instanceof ApiClientError &&
        err.status === 401 &&
        err.code === ERROR_CODES.AUTH_001 &&
        err.kind === 'api'
    );

    const conflictClient = createApiClient({
      baseUrl: 'https://api.example.com',
      fetchImpl: async () =>
        jsonResponse({ code: ERROR_CODES.AUTH_003, message: 'Tên tài khoản đã tồn tại.' }, 409),
    });

    await assert.rejects(
      () => conflictClient.request('/api/auth/register', { method: 'POST', body: {} }),
      (err: unknown) =>
        err instanceof ApiClientError &&
        err.status === 409 &&
        err.code === ERROR_CODES.AUTH_003
    );
  });

  it('converts network errors and malformed non-JSON responses into safe ApiClientErrors', async () => {
    const offlineClient = createApiClient({
      baseUrl: 'https://api.example.com',
      fetchImpl: async () => {
        throw new TypeError('Failed to fetch');
      },
    });

    await assert.rejects(
      () => offlineClient.request('/api/auth/refresh', { method: 'POST', withCredentials: true }),
      (err: unknown) =>
        err instanceof ApiClientError &&
        err.status === 0 &&
        err.code === ERROR_CODES.NETWORK_001 &&
        err.kind === 'network'
    );

    const htmlErrorClient = createApiClient({
      baseUrl: 'https://api.example.com',
      fetchImpl: async () => new Response('<html>502 Bad Gateway</html>', { status: 502 }),
    });

    await assert.rejects(
      () => htmlErrorClient.request('/api/auth/login', { method: 'POST', body: {} }),
      (err: unknown) =>
        err instanceof ApiClientError &&
        err.status === 502 &&
        err.kind === 'parse' &&
        !err.message.includes('<html>')
    );
  });

  it('sends credentials: include ONLY on cookie-based auth routes (login, refresh, logout)', async () => {
    const calls: { url: string; credentials: RequestCredentials | undefined; authHeader?: string }[] = [];

    const client = createApiClient({
      baseUrl: 'https://api.example.com',
      fetchImpl: async (input, init) => {
        const headers = (init?.headers ?? {}) as Record<string, string>;
        calls.push({
          url: String(input),
          credentials: init?.credentials,
          authHeader: headers.Authorization,
        });
        return jsonResponse({ ok: true }, 200);
      },
    });

    const authApi = createAuthApi(client);
    await authApi.register({ username: 'KyThu01', email: 'a@b.com', password: 'Password123' });
    await authApi.login({ email: 'a@b.com', password: 'Password123' });
    await authApi.refresh();
    await authApi.logout();
    await authApi.getCurrentUser('jwt-token');

    assert.deepEqual(
      calls.map((c) => [c.url.replace('https://api.example.com', ''), c.credentials, Boolean(c.authHeader)]),
      [
        ['/api/auth/register', 'same-origin', false],
        ['/api/auth/login', 'include', false],
        ['/api/auth/refresh', 'include', false],
        ['/api/auth/logout', 'include', false],
        ['/api/users/me', 'same-origin', true],
      ]
    );
  });
});

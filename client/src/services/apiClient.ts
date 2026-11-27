import {
  ERROR_CODES,
  type ApiErrorResponse,
  type ErrorCode,
} from '@xiangqi-social/shared';

export type ApiErrorKind = 'api' | 'network' | 'parse';

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: ErrorCode;
  public readonly kind: ApiErrorKind;
  public readonly details?: Readonly<Record<string, readonly string[]>>;

  constructor(params: {
    readonly status: number;
    readonly code: ErrorCode;
    readonly message: string;
    readonly kind: ApiErrorKind;
    readonly details?: Readonly<Record<string, readonly string[]>>;
  }) {
    super(params.message);
    this.name = 'ApiClientError';
    this.status = params.status;
    this.code = params.code;
    this.kind = params.kind;
    this.details = params.details;
  }
}

export type FetchLike = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;

export interface ApiClientConfig {
  readonly baseUrl: string;
  readonly fetchImpl?: FetchLike;
}

export interface ApiRequestOptions {
  readonly method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  readonly body?: unknown;
  readonly accessToken?: string | null;
  readonly withCredentials?: boolean;
  readonly signal?: AbortSignal;
}

export interface ApiClient {
  request<TResponse>(path: string, options?: ApiRequestOptions): Promise<TResponse>;
}

const VALID_ERROR_CODES = new Set<string>(Object.values(ERROR_CODES));

function isKnownErrorCode(value: unknown): value is ErrorCode {
  return typeof value === 'string' && VALID_ERROR_CODES.has(value);
}

function parseErrorDetails(value: unknown): Readonly<Record<string, readonly string[]>> | undefined {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return undefined;
  }

  const normalized: Record<string, string[]> = {};
  for (const [key, rawList] of Object.entries(value as Record<string, unknown>)) {
    if (Array.isArray(rawList)) {
      const messages = rawList.filter((item): item is string => typeof item === 'string');
      if (messages.length > 0) {
        normalized[key] = messages;
      }
    }
  }

  return Object.keys(normalized).length > 0 ? normalized : undefined;
}

function parseBackendErrorPayload(payload: unknown): ApiErrorResponse | null {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return null;
  }

  const record = payload as Record<string, unknown>;
  if (!isKnownErrorCode(record.code) || typeof record.message !== 'string') {
    return null;
  }

  const details = parseErrorDetails(record.details);
  return details
    ? { code: record.code, message: record.message, details }
    : { code: record.code, message: record.message };
}

function buildRequestUrl(baseUrl: string, path: string): string {
  const normalizedBase = baseUrl.replace(/\/+$/, '');
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${normalizedBase}${normalizedPath}`;
}

function fallbackErrorCodeForStatus(status: number): ErrorCode {
  if (status === 401) return ERROR_CODES.AUTH_004;
  if (status === 404) return ERROR_CODES.USER_001;
  if (status === 400 || status === 429) return ERROR_CODES.VALIDATION_001;
  return ERROR_CODES.NETWORK_001;
}

/**
 * Centralized typed HTTP client built on native fetch (UI-independent).
 * - Uses configured base URL (no hardcoded hosts).
 * - Sends HttpOnly cookies only when `withCredentials` is true.
 * - Parses backend ApiErrorResponse consistently without exposing internal details.
 */
export function createApiClient({ baseUrl, fetchImpl }: ApiClientConfig): ApiClient {
  const executeFetch: FetchLike = fetchImpl ?? ((input, init) => globalThis.fetch(input, init));

  return {
    async request<TResponse>(path: string, options: ApiRequestOptions = {}): Promise<TResponse> {
      const {
        method = 'GET',
        body,
        accessToken,
        withCredentials = false,
        signal,
      } = options;

      const headers: Record<string, string> = {
        Accept: 'application/json',
      };

      if (body !== undefined) {
        headers['Content-Type'] = 'application/json';
      }

      if (accessToken) {
        headers['Authorization'] = `Bearer ${accessToken}`;
      }

      let response: Response;
      try {
        response = await executeFetch(buildRequestUrl(baseUrl, path), {
          method,
          headers,
          body: body !== undefined ? JSON.stringify(body) : undefined,
          credentials: withCredentials ? 'include' : 'same-origin',
          signal,
        });
      } catch {
        throw new ApiClientError({
          status: 0,
          code: ERROR_CODES.NETWORK_001,
          message: 'Không thể kết nối đến máy chủ. Vui lòng kiểm tra mạng và thử lại.',
          kind: 'network',
        });
      }

      let rawText: string;
      try {
        rawText = await response.text();
      } catch {
        throw new ApiClientError({
          status: response.status,
          code: ERROR_CODES.NETWORK_001,
          message: 'Không thể đọc phản hồi từ máy chủ.',
          kind: 'network',
        });
      }

      let parsedJson: unknown = null;
      if (rawText.trim().length > 0) {
        try {
          parsedJson = JSON.parse(rawText);
        } catch {
          if (response.ok) {
            throw new ApiClientError({
              status: response.status,
              code: ERROR_CODES.NETWORK_001,
              message: 'Phản hồi từ máy chủ không đúng định dạng.',
              kind: 'parse',
            });
          }
          throw new ApiClientError({
            status: response.status,
            code: fallbackErrorCodeForStatus(response.status),
            message: 'Máy chủ trả về phản hồi không hợp lệ.',
            kind: 'parse',
          });
        }
      }

      if (!response.ok) {
        const backendError = parseBackendErrorPayload(parsedJson);
        if (backendError) {
          throw new ApiClientError({
            status: response.status,
            code: backendError.code,
            message: backendError.message,
            details: backendError.details,
            kind: 'api',
          });
        }

        throw new ApiClientError({
          status: response.status,
          code: fallbackErrorCodeForStatus(response.status),
          message: 'Yêu cầu không thành công. Vui lòng thử lại sau.',
          kind: 'api',
        });
      }

      if (parsedJson === null || typeof parsedJson !== 'object') {
        throw new ApiClientError({
          status: response.status,
          code: ERROR_CODES.NETWORK_001,
          message: 'Phản hồi từ máy chủ thiếu dữ liệu hợp lệ.',
          kind: 'parse',
        });
      }

      return parsedJson as TResponse;
    },
  };
}

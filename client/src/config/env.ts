export class FrontendEnvError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'FrontendEnvError';
  }
}

/**
 * Resolves and validates the configured API base URL without falling back to hardcoded hosts.
 * Allows empty string ("") only when explicitly configured for same-origin reverse-proxy setups.
 */
export function resolveApiBaseUrl(rawBaseUrl: string | undefined): string {
  if (rawBaseUrl === undefined) {
    throw new FrontendEnvError(
      'Missing VITE_API_BASE_URL environment variable. Configure VITE_API_BASE_URL in client/.env.'
    );
  }

  const trimmed = rawBaseUrl.trim();
  if (trimmed === '') {
    return '';
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new FrontendEnvError('VITE_API_BASE_URL must be a valid http:// or https:// URL.');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new FrontendEnvError('VITE_API_BASE_URL must use http:// or https:// protocol.');
  }

  return trimmed.replace(/\/+$/, '');
}

export function getApiBaseUrl(): string {
  const metaEnv = (import.meta as ImportMeta & { env?: { VITE_API_BASE_URL?: string } }).env;
  return resolveApiBaseUrl(metaEnv?.VITE_API_BASE_URL);
}

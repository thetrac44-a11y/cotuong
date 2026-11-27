import type { CookieOptions, Response } from 'express';
import type { ServerEnv } from '../config/env.ts';

export const REFRESH_COOKIE_NAME = 'xiangqi_refresh_token';
export const REFRESH_COOKIE_PATH = '/api/auth';

function buildBaseRefreshCookieOptions(
  env: Pick<ServerEnv, 'cookieSecure' | 'cookieSameSite'>
): CookieOptions {
  return {
    httpOnly: true,
    secure: env.cookieSecure,
    sameSite: env.cookieSameSite,
    path: REFRESH_COOKIE_PATH,
  };
}

export function setRefreshCookie(
  res: Response,
  rawToken: string,
  env: Pick<ServerEnv, 'cookieSecure' | 'cookieSameSite' | 'refreshTokenTtlDays'>
): void {
  const maxAgeMs = env.refreshTokenTtlDays * 24 * 60 * 60 * 1000;
  res.cookie(REFRESH_COOKIE_NAME, rawToken, {
    ...buildBaseRefreshCookieOptions(env),
    maxAge: maxAgeMs,
  });
}

export function clearRefreshCookie(
  res: Response,
  env: Pick<ServerEnv, 'cookieSecure' | 'cookieSameSite'>
): void {
  res.clearCookie(REFRESH_COOKIE_NAME, buildBaseRefreshCookieOptions(env));
}

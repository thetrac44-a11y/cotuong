import { Router, type NextFunction, type Request, type Response } from 'express';
import type { PrismaClient } from '@prisma/client';
import type { ServerEnv } from '../../config/env.ts';
import {
  REFRESH_COOKIE_NAME,
  clearRefreshCookie,
  setRefreshCookie,
} from '../../lib/cookies.ts';
import {
  createAuthRateLimiter,
  createRegisterRateLimiter,
} from '../../middleware/rate-limit.ts';
import { registerUser } from './register.service.ts';
import {
  loginUser,
  logoutUserSession,
  refreshUserSession,
} from './session.service.ts';

export interface CreateAuthRouterOptions {
  readonly prisma: PrismaClient;
  readonly env: ServerEnv;
}

export function createAuthRouter({ prisma, env }: CreateAuthRouterOptions): Router {
  const router = Router();
  const registerLimiter = createRegisterRateLimiter({
    windowMs: env.rateLimitAuthWindowMs,
    max: env.rateLimitAuthMax,
  });
  const loginLimiter = createAuthRateLimiter({
    windowMs: env.rateLimitAuthWindowMs,
    max: env.rateLimitAuthMax,
    message: 'Quá nhiều yêu cầu đăng nhập. Vui lòng thử lại sau.',
  });
  const refreshLimiter = createAuthRateLimiter({
    windowMs: env.rateLimitAuthWindowMs,
    max: env.rateLimitAuthMax,
    message: 'Quá nhiều yêu cầu làm mới phiên. Vui lòng thử lại sau.',
  });

  router.post(
    '/register',
    registerLimiter,
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const result = await registerUser(prisma, req.body);
        res.status(201).json(result);
      } catch (error) {
        next(error);
      }
    }
  );

  router.post(
    '/login',
    loginLimiter,
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const { rawRefreshToken, response } = await loginUser(prisma, env, req.body);
        setRefreshCookie(res, rawRefreshToken, env);
        res.status(200).json(response);
      } catch (error) {
        next(error);
      }
    }
  );

  router.post(
    '/refresh',
    refreshLimiter,
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const rawCookieToken = (req.cookies as Record<string, unknown> | undefined)?.[
          REFRESH_COOKIE_NAME
        ];
        const { rawRefreshToken, response } = await refreshUserSession(
          prisma,
          env,
          rawCookieToken
        );
        setRefreshCookie(res, rawRefreshToken, env);
        res.status(200).json(response);
      } catch (error) {
        clearRefreshCookie(res, env);
        next(error);
      }
    }
  );

  router.post('/logout', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const rawCookieToken = (req.cookies as Record<string, unknown> | undefined)?.[
        REFRESH_COOKIE_NAME
      ];
      const response = await logoutUserSession(prisma, rawCookieToken);
      clearRefreshCookie(res, env);
      res.status(200).json(response);
    } catch (error) {
      clearRefreshCookie(res, env);
      next(error);
    }
  });

  return router;
}

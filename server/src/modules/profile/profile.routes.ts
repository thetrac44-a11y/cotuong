import { Router, type NextFunction, type Response } from 'express';
import type { PrismaClient } from '@prisma/client';
import { ERROR_CODES } from '@xiangqi-social/shared';
import type { ServerEnv } from '../../config/env.ts';
import { AppError } from '../../lib/app-error.ts';
import {
  createRequireAuthMiddleware,
  type AuthenticatedRequest,
} from '../../middleware/auth.middleware.ts';
import {
  getCurrentUser,
  getPublicProfileByUsername,
  updateCurrentUserProfile,
} from './profile.service.ts';

export interface CreateUsersRouterOptions {
  readonly prisma: PrismaClient;
  readonly env: ServerEnv;
}

export function createUsersRouter({ prisma, env }: CreateUsersRouterOptions): Router {
  const router = Router();
  const requireAuth = createRequireAuthMiddleware(env);

  router.get(
    '/me',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        if (!req.auth) {
          throw new AppError(401, ERROR_CODES.AUTH_004, 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.');
        }
        const currentUser = await getCurrentUser(prisma, req.auth.userId);
        res.status(200).json(currentUser);
      } catch (error) {
        next(error);
      }
    }
  );

  router.patch(
    '/me',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        if (!req.auth) {
          throw new AppError(401, ERROR_CODES.AUTH_004, 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.');
        }
        const updatedUser = await updateCurrentUserProfile(prisma, req.auth.userId, req.body);
        res.status(200).json(updatedUser);
      } catch (error) {
        next(error);
      }
    }
  );

  router.get(
    '/:username',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        const publicProfile = await getPublicProfileByUsername(prisma, req.params.username);
        res.status(200).json(publicProfile);
      } catch (error) {
        next(error);
      }
    }
  );

  return router;
}

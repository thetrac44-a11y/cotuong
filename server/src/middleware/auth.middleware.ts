import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { ERROR_CODES } from '@xiangqi-social/shared';
import type { ServerEnv } from '../config/env.ts';
import { AppError } from '../lib/app-error.ts';
import { verifyAccessToken } from '../lib/jwt.ts';

export interface AuthenticatedUserContext {
  readonly userId: string;
  readonly username: string;
  readonly tokenId: string;
}

export interface AuthenticatedRequest extends Request {
  auth?: AuthenticatedUserContext;
}

const BEARER_HEADER_PATTERN = /^Bearer (\S+)$/;
const GENERIC_UNAUTHORIZED_MESSAGE = 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.';

/**
 * Reusable Express JWT authentication middleware (M3B.3.1).
 * Strictly verifies HS256 signature, issuer, audience, expiry, UUID sub, and type === 'access'.
 */
export function createRequireAuthMiddleware(
  env: Pick<ServerEnv, 'jwtAccessSecret'>
): RequestHandler {
  return (req: AuthenticatedRequest, _res: Response, next: NextFunction) => {
    const authHeader = req.headers.authorization;
    if (typeof authHeader !== 'string') {
      next(new AppError(401, ERROR_CODES.AUTH_004, GENERIC_UNAUTHORIZED_MESSAGE));
      return;
    }

    const match = BEARER_HEADER_PATTERN.exec(authHeader);
    const token = match?.[1];
    if (!token) {
      next(new AppError(401, ERROR_CODES.AUTH_004, GENERIC_UNAUTHORIZED_MESSAGE));
      return;
    }

    try {
      const verified = verifyAccessToken(token, env);
      req.auth = {
        userId: verified.sub,
        username: verified.username,
        tokenId: verified.jti,
      };
      next();
    } catch {
      next(new AppError(401, ERROR_CODES.AUTH_004, GENERIC_UNAUTHORIZED_MESSAGE));
    }
  };
}

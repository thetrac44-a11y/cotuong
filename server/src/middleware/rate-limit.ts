import rateLimit, { type RateLimitRequestHandler } from 'express-rate-limit';
import { ERROR_CODES, type ApiErrorResponse } from '@xiangqi-social/shared';

export interface AuthRateLimiterOptions {
  readonly windowMs: number;
  readonly max: number;
  readonly message?: string;
}

export function createAuthRateLimiter({
  windowMs,
  max,
  message = 'Quá nhiều yêu cầu xác thực. Vui lòng thử lại sau.',
}: AuthRateLimiterOptions): RateLimitRequestHandler {
  return rateLimit({
    windowMs,
    limit: max,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    handler: (_req, res) => {
      const payload: ApiErrorResponse = {
        code: ERROR_CODES.VALIDATION_001,
        message,
      };
      res.status(429).json(payload);
    },
  });
}

export function createRegisterRateLimiter({
  windowMs,
  max,
}: Pick<AuthRateLimiterOptions, 'windowMs' | 'max'>): RateLimitRequestHandler {
  return createAuthRateLimiter({
    windowMs,
    max,
    message: 'Quá nhiều yêu cầu đăng ký. Vui lòng thử lại sau.',
  });
}

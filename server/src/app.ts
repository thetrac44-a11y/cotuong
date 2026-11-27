import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { type Express, type NextFunction, type Request, type Response } from 'express';
import type { PrismaClient } from '@prisma/client';
import {
  ERROR_CODES,
  type ApiErrorResponse,
  type HealthResponse,
} from '@xiangqi-social/shared';
import type { ServerEnv } from './config/env.ts';
import { AppError } from './lib/app-error.ts';
import { createAuthRouter } from './modules/auth/auth.routes.ts';
import { createUsersRouter } from './modules/profile/profile.routes.ts';

export interface CreateAppOptions {
  readonly env: ServerEnv;
  readonly checkDbHealth: () => Promise<boolean>;
  readonly prisma?: PrismaClient;
}

export function createApp({ env, checkDbHealth, prisma }: CreateAppOptions): Express {
  const app = express();

  app.disable('x-powered-by');
  app.use(
    cors({
      origin: [...env.corsOrigins],
      credentials: true,
    })
  );
  app.use(cookieParser());
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', async (_req: Request, res: Response) => {
    const isConnected = await checkDbHealth();
    const payload: HealthResponse = {
      status: isConnected ? 'ok' : 'error',
      database: isConnected ? 'connected' : 'disconnected',
      timestamp: new Date().toISOString(),
    };

    res.status(isConnected ? 200 : 503).json(payload);
  });

  if (prisma) {
    app.use('/api/auth', createAuthRouter({ prisma, env }));
    app.use('/api/users', createUsersRouter({ prisma, env }));
  }

  app.use((_req: Request, res: Response) => {
    const errorPayload: ApiErrorResponse = {
      code: ERROR_CODES.VALIDATION_001,
      message: 'Endpoint not found.',
    };
    res.status(404).json(errorPayload);
  });

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof AppError) {
      const errorPayload: ApiErrorResponse = err.details
        ? { code: err.code, message: err.message, details: err.details }
        : { code: err.code, message: err.message };
      res.status(err.statusCode).json(errorPayload);
      return;
    }

    if (
      err instanceof SyntaxError &&
      'status' in err &&
      (err as { status?: unknown }).status === 400
    ) {
      const errorPayload: ApiErrorResponse = {
        code: ERROR_CODES.VALIDATION_001,
        message: 'Invalid JSON request body.',
      };
      res.status(400).json(errorPayload);
      return;
    }

    const errorPayload: ApiErrorResponse = {
      code: ERROR_CODES.NETWORK_001,
      message: 'Internal server error.',
    };
    res.status(500).json(errorPayload);
  });

  return app;
}

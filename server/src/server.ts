import http from 'node:http';
import { AVATAR_PRESET_IDS, ERROR_CODES } from '@xiangqi-social/shared';
import { INITIAL_XIANGQI_FEN } from '@xiangqi-social/xiangqi-engine';
import { createApp } from './app.ts';
import { EnvValidationError, loadEnv } from './config/env.ts';
import { checkDatabaseHealth, createPrismaClient } from './lib/prisma.ts';

function verifyWorkspaceRuntimeContracts(): void {
  if (!ERROR_CODES.GAME_001 || AVATAR_PRESET_IDS.length !== 5 || !INITIAL_XIANGQI_FEN.includes('RHEAKAEHR')) {
    throw new Error('Workspace runtime contract verification failed.');
  }
}

async function main(): Promise<void> {
  verifyWorkspaceRuntimeContracts();

  let env;
  try {
    env = loadEnv();
  } catch (error) {
    if (error instanceof EnvValidationError) {
      console.error(error.message);
    } else {
      console.error('Failed to load environment configuration.');
    }
    process.exit(1);
  }

  const prisma = createPrismaClient(env.databaseUrl);
  const app = createApp({
    env,
    prisma,
    checkDbHealth: () => checkDatabaseHealth(prisma),
  });

  const server = http.createServer(app);
  let shuttingDown = false;

  const shutdown = (signal: string) => {
    if (shuttingDown) {
      return;
    }
    shuttingDown = true;
    console.info(`[server] Received ${signal}, shutting down gracefully...`);

    server.close((closeError) => {
      void prisma
        .$disconnect()
        .catch(() => undefined)
        .finally(() => {
          if (closeError) {
            console.error('[server] Error while closing HTTP server.');
            process.exit(1);
          }
          process.exit(0);
        });
    });
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));

  server.listen(env.port, '127.0.0.1', () => {
    console.info(`[server] Xiangqi Social backend listening on http://127.0.0.1:${env.port} (${env.nodeEnv})`);
  });
}

void main();

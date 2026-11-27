import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { describe, it } from 'node:test';
import { ERROR_CODES, type HealthResponse } from '@xiangqi-social/shared';
import { createApp } from '../src/app.ts';
import type { ServerEnv } from '../src/config/env.ts';

const TEST_ENV: ServerEnv = {
  nodeEnv: 'test',
  port: 0,
  databaseUrl: 'postgresql://xiangqi_dev:secret@127.0.0.1:5432/xiangqi_social_dev?schema=public',
  corsOrigins: ['http://localhost:5173'],
  jwtAccessSecret: 'a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6q7r8',
  jwtAccessExpiresIn: '15m',
  jwtAccessExpiresInSeconds: 900,
  refreshTokenTtlDays: 7,
  cookieSecure: false,
  cookieSameSite: 'lax',
  rateLimitAuthWindowMs: 900000,
  rateLimitAuthMax: 20,
};

async function withServer(
  checkDbHealth: () => Promise<boolean>,
  fn: (baseUrl: string) => Promise<void>
): Promise<void> {
  const app = createApp({ env: TEST_ENV, checkDbHealth });
  const server = http.createServer(app);

  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve());
  });

  const { port } = server.address() as AddressInfo;
  try {
    await fn(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  }
}

describe('AC-M3A-07: GET /api/health endpoint', () => {
  it('returns 200 OK with database connected when DB probe succeeds', async () => {
    await withServer(
      async () => true,
      async (baseUrl) => {
        const res = await fetch(`${baseUrl}/api/health`, {
          headers: { Origin: 'http://localhost:5173' },
        });
        assert.equal(res.status, 200);
        assert.equal(res.headers.get('x-powered-by'), null);
        assert.equal(res.headers.get('access-control-allow-origin'), 'http://localhost:5173');

        const body = (await res.json()) as HealthResponse;
        assert.equal(body.status, 'ok');
        assert.equal(body.database, 'connected');
        assert.ok(!Number.isNaN(Date.parse(body.timestamp)));
      }
    );
  });

  it('returns 503 with database disconnected and zero secrets or stack traces when DB probe fails', async () => {
    await withServer(
      async () => false,
      async (baseUrl) => {
        const res = await fetch(`${baseUrl}/api/health`);
        assert.equal(res.status, 503);

        const rawText = await res.text();
        assert.ok(!rawText.includes('postgresql://'));
        assert.ok(!rawText.includes('secret'));
        assert.ok(!rawText.includes('stack'));

        const body = JSON.parse(rawText) as HealthResponse;
        assert.equal(body.status, 'error');
        assert.equal(body.database, 'disconnected');
        assert.ok(!Number.isNaN(Date.parse(body.timestamp)));
      }
    );
  });

  it('returns safe standardized 404 JSON for unknown routes', async () => {
    await withServer(
      async () => true,
      async (baseUrl) => {
        const res = await fetch(`${baseUrl}/api/non-existent`);
        assert.equal(res.status, 404);
        const body = (await res.json()) as { code: string; message: string };
        assert.equal(body.code, ERROR_CODES.VALIDATION_001);
      }
    );
  });
});

import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import type { HealthResponse } from '@xiangqi-social/shared';
import { loadEnv } from '../src/config/env.ts';

const CURRENT_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(CURRENT_DIR, '../..');
const SERVER_ENTRY = path.resolve(REPO_ROOT, 'server/dist/server.js');
const SHARED_ENTRY = path.resolve(REPO_ROOT, 'packages/shared/dist/index.js');
const ENGINE_ENTRY = path.resolve(REPO_ROOT, 'packages/xiangqi-engine/dist/index.js');

const TEST_DATABASE_URL = loadEnv().databaseUrl;

async function getFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.listen(0, '127.0.0.1', () => {
      const address = srv.address();
      if (!address || typeof address === 'string') {
        srv.close(() => reject(new Error('Could not acquire ephemeral port')));
        return;
      }
      const { port } = address;
      srv.close((err) => (err ? reject(err) : resolve(port)));
    });
    srv.on('error', reject);
  });
}

async function waitForHealth(url: string, timeoutMs = 10000): Promise<Response> {
  const deadline = Date.now() + timeoutMs;
  let lastError: unknown;

  while (Date.now() < deadline) {
    try {
      const res = await fetch(url);
      return res;
    } catch (error) {
      lastError = error;
      await new Promise((r) => setTimeout(r, 150));
    }
  }
  throw new Error(`Timed out waiting for ${url}: ${String(lastError)}`);
}

describe('AC-M3A-08: Plain Node.js production build and startup smoke test', () => {
  it('starts compiled server/dist/server.js without tsx, serves /api/health 200 OK, and shuts down cleanly', async () => {
    assert.equal(existsSync(ENGINE_ENTRY), true, 'packages/xiangqi-engine/dist/index.js must exist');
    assert.equal(existsSync(SHARED_ENTRY), true, 'packages/shared/dist/index.js must exist');
    assert.equal(existsSync(SERVER_ENTRY), true, 'server/dist/server.js must exist');

    const port = await getFreePort();
    const stderrChunks: string[] = [];
    const stdoutChunks: string[] = [];

    const child = spawn(process.execPath, [SERVER_ENTRY], {
      cwd: path.resolve(REPO_ROOT, 'server'),
      env: {
        PATH: process.env.PATH,
        SYSTEMROOT: process.env.SYSTEMROOT,
        NODE_ENV: 'production',
        PORT: String(port),
        DATABASE_URL: TEST_DATABASE_URL,
        CORS_ORIGIN: 'https://xiangqi.example.com',
        JWT_ACCESS_SECRET: 'prod_smoke_test_secret_key_with_32_plus_chars',
        COOKIE_SECURE: 'true',
        COOKIE_SAME_SITE: 'lax',
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    child.stdout.on('data', (chunk: Buffer) => stdoutChunks.push(chunk.toString('utf8')));
    child.stderr.on('data', (chunk: Buffer) => stderrChunks.push(chunk.toString('utf8')));

    try {
      const res = await waitForHealth(`http://127.0.0.1:${port}/api/health`);
      assert.equal(
        res.status,
        200,
        `Expected 200 OK from compiled production server, got ${res.status}. stderr=${stderrChunks.join('')}`
      );
      const body = (await res.json()) as HealthResponse;
      assert.equal(body.status, 'ok');
      assert.equal(body.database, 'connected');
      assert.ok(!Number.isNaN(Date.parse(body.timestamp)));

      const combinedLogs = stdoutChunks.join('') + stderrChunks.join('');
      assert.ok(
        !combinedLogs.includes('prod_smoke_test_secret_key_with_32_plus_chars'),
        'Startup logs must never print JWT_ACCESS_SECRET'
      );
    } finally {
      const exitPromise = new Promise<{ code: number | null; signal: NodeJS.Signals | null }>(
        (resolve) => {
          child.once('exit', (code, signal) => resolve({ code, signal }));
        }
      );

      child.kill('SIGTERM');
      const exitResult = await exitPromise;

      if (process.platform !== 'win32') {
        assert.equal(exitResult.code, 0, 'Expected clean exit code 0 on SIGTERM');
      } else {
        assert.ok(
          exitResult.code === 0 || exitResult.signal === 'SIGTERM',
          `Unexpected Windows termination result: ${JSON.stringify(exitResult)}`
        );
      }
    }
  });
});

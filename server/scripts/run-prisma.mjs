import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const serverDir = path.resolve(scriptDir, '..');
const repoRoot = path.resolve(serverDir, '..');

for (const candidate of [path.join(serverDir, '.env'), path.join(repoRoot, '.env')]) {
  if (existsSync(candidate)) {
    dotenv.config({ path: candidate, override: false });
  }
}

const prismaArgs = process.argv.slice(2);
const prismaBin = path.join(
  repoRoot,
  'node_modules',
  '.bin',
  process.platform === 'win32' ? 'prisma.cmd' : 'prisma'
);

const result =
  process.platform === 'win32'
    ? spawnSync('cmd.exe', ['/d', '/s', '/c', prismaBin, ...prismaArgs], {
        cwd: serverDir,
        env: process.env,
        stdio: 'inherit',
      })
    : spawnSync(prismaBin, prismaArgs, {
        cwd: serverDir,
        env: process.env,
        stdio: 'inherit',
      });

process.exit(result.status ?? 1);

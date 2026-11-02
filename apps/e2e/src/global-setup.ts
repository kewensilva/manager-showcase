import { execSync } from 'node:child_process';
import { rmSync } from 'node:fs';
import { resolve } from 'node:path';
import { OUTBOX_DIR } from '../playwright.config';

/** Recria o banco de testes (migrations + seed) e limpa a caixa de saída. */
export default function globalSetup(): void {
  const root = resolve(__dirname, '../../..');
  const env = {
    ...process.env,
    DATABASE_URL: process.env['E2E_DATABASE_URL'],
    NODE_ENV: 'test',
  };
  if (!env.DATABASE_URL) throw new Error('E2E_DATABASE_URL ausente');
  if (env.DATABASE_URL === process.env['DATABASE_URL']) {
    throw new Error('E2E_DATABASE_URL não pode ser igual a DATABASE_URL');
  }
  execSync('pnpm exec prisma migrate reset --force', {
    cwd: root,
    env,
    stdio: 'pipe',
  });
  execSync('pnpm exec prisma db seed', { cwd: root, env, stdio: 'pipe' });
  rmSync(OUTBOX_DIR, { recursive: true, force: true });
}

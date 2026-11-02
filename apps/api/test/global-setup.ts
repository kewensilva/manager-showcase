import { execSync } from 'node:child_process';
import { e2eDatabaseUrl, workspaceRoot } from './e2e-env';

/** Recria o banco de testes: drop + migrations + seed de demonstração. */
export default function globalSetup(): void {
  const env = {
    ...process.env,
    DATABASE_URL: e2eDatabaseUrl(),
    NODE_ENV: 'test',
  };
  const run = (command: string) =>
    execSync(command, { cwd: workspaceRoot, env, stdio: 'pipe' });

  run('pnpm exec prisma migrate reset --force');
  run('pnpm exec prisma db seed');
}

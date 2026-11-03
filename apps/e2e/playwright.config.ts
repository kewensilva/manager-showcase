import { defineConfig, devices } from '@playwright/test';
import { config as loadEnv } from 'dotenv';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';

/**
 * Testes de navegador dos três fluxos da seção 13 do .CLAUDE.md, com os
 * quatro apps rodando contra o banco de E2E_DATABASE_URL (recriado a cada
 * execução, como nos e2e da API).
 */
const root = resolve(__dirname, '../..');
loadEnv({ path: resolve(root, '.env'), quiet: true });

const databaseUrl = process.env['E2E_DATABASE_URL'];
if (!databaseUrl) {
  throw new Error(
    'Defina E2E_DATABASE_URL (banco descartável, recriado a cada execução).',
  );
}

/**
 * Falha já, com instrução, se o banco não aceita conexão. Sem isso a API sobe
 * com /health em 503 e o Playwright só desiste após o timeout dos servidores
 * (que sobem antes do globalSetup).
 */
function assertDatabaseReachable(url: string): void {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error(
      `E2E_DATABASE_URL inválida: "${url}". Use a URL completa, ex.: postgres://usuario:senha@localhost:5433/banco`,
    );
  }
  const { hostname, port } = parsed;
  const probe = `require('net').connect({host:${JSON.stringify(hostname)},port:${Number(port) || 5432},timeout:3000})
    .on('connect',function(){this.end();process.exit(0)})
    .on('timeout',()=>process.exit(1)).on('error',()=>process.exit(1))`;
  try {
    execFileSync(process.execPath, ['-e', probe], {
      stdio: 'ignore',
      timeout: 5000,
    });
  } catch {
    throw new Error(
      [
        `Banco de testes inacessível em ${hostname}:${port || 5432} (E2E_DATABASE_URL).`,
        'Suba o Postgres do docker-compose (pnpm infra:up) ou, sem Docker, rode',
        '"pnpm prisma dev --name e2e --detach" e use a URL TCP que ele mostrar',
        'como E2E_DATABASE_URL. Atenção: esse banco é apagado a cada execução.',
      ].join('\n'),
    );
  }
}

assertDatabaseReachable(databaseUrl);

export const OUTBOX_DIR = resolve(__dirname, '.outbox');

/** Ambiente dos servidores: banco de testes, e-mails em arquivo, sem jobs. */
const serverEnv = {
  ...(process.env as Record<string, string>),
  DATABASE_URL: databaseUrl,
  NODE_ENV: 'test',
  LOG_LEVEL: 'warn',
  JOBS_CRON: 'off',
  MAIL_OUTBOX_DIR: OUTBOX_DIR,
  NX_DAEMON: 'false',
  NX_TUI: 'false',
  JWT_ACCESS_SECRET:
    process.env['JWT_ACCESS_SECRET'] ||
    'playwright-secret-0123456789abcdef0123456789',
  S3_ENDPOINT: process.env['S3_ENDPOINT'] || 'http://localhost:9000',
  S3_REGION: process.env['S3_REGION'] || 'us-east-1',
  S3_ACCESS_KEY: process.env['S3_ACCESS_KEY'] || 'test',
  S3_SECRET_KEY: process.env['S3_SECRET_KEY'] || 'test',
  S3_BUCKET: process.env['S3_BUCKET'] || 'test',
  S3_PUBLIC_URL: process.env['S3_PUBLIC_URL'] || 'http://localhost:9000/test',
  SMTP_HOST: process.env['SMTP_HOST'] || 'localhost',
  SMTP_PORT: process.env['SMTP_PORT'] || '1025',
  STOREFRONT_ORIGIN_SCHEME: 'http',
  STOREFRONT_ORIGIN_PORT: '4000',
};

const server = (project: string, url: string) => ({
  command: `pnpm nx serve ${project}`,
  cwd: root,
  url,
  env: serverEnv,
  timeout: 240_000,
  reuseExistingServer: false,
  stdout: 'ignore' as const,
  stderr: 'pipe' as const,
});

export default defineConfig({
  testDir: './src',
  outputDir: './test-results',
  globalSetup: './src/global-setup.ts',
  fullyParallel: false,
  workers: 1,
  retries: process.env['CI'] ? 1 : 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: process.env['CI']
    ? [
        ['github'],
        ['html', { open: 'never', outputFolder: 'playwright-report' }],
      ]
    : 'list',
  use: {
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    server('api', 'http://localhost:3000/api/health'),
    server('master-admin', 'http://localhost:4200/login'),
    server('store-admin', 'http://localhost:4300/login'),
    // Não depende de dados: o seed roda no globalSetup, depois dos servidores.
    server('storefront', 'http://localhost:4000/__health'),
  ],
});

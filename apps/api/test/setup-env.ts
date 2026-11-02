import { e2eDatabaseUrl } from './e2e-env';

// Variáveis da API durante os testes. Valores padrão permitem rodar no CI sem .env.
process.env['DATABASE_URL'] = e2eDatabaseUrl();
process.env['NODE_ENV'] = 'test';
process.env['LOG_LEVEL'] = 'silent';

const defaults: Record<string, string> = {
  JWT_ACCESS_SECRET: 'e2e-secret-0123456789abcdef0123456789abcdef',
  S3_ENDPOINT: 'http://localhost:9000',
  S3_REGION: 'us-east-1',
  S3_ACCESS_KEY: 'test',
  S3_SECRET_KEY: 'test',
  S3_BUCKET: 'test',
  S3_PUBLIC_URL: 'http://localhost:9000/test',
  SMTP_HOST: 'localhost',
  SMTP_PORT: '1025',
  SEED_DEFAULT_PASSWORD: 'showcase-dev',
  CRON_SECRET: 'e2e-cron-secret-0123456789',
  INTERNAL_API_SECRET: 'e2e-internal-secret-0123456789abcdef',
  SEED_SUPER_ADMIN_EMAIL: 'admin@showcase.test',
};
// Vazio (`VAR=` no .env) também conta como ausente.
for (const [key, value] of Object.entries(defaults)) {
  if (!process.env[key]) process.env[key] = value;
}

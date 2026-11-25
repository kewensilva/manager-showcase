import { parseTrustProxy } from '@manager-showcase/shared/contracts';
import { z } from 'zod';

/** Variável opcional em que vazio (`VAR=` no .env) conta como ausente. */
const optional = <T extends z.ZodType>(schema: T) =>
  z.preprocess(
    (value) => (value === '' ? undefined : value),
    schema.optional(),
  );

export const envSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),
  API_PORT: z.coerce.number().int().positive().default(3000),
  LOG_LEVEL: z
    .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
    .default('info'),
  DATABASE_URL: z.url(),
  // Conexões por instância. Em serverless (Vercel) use 1–3 e o pooler do
  // Supabase (modo transação, porta 6543) em DATABASE_URL.
  DATABASE_POOL_MAX: z.coerce.number().int().positive().default(10),
  JWT_ACCESS_SECRET: z.string().min(32),
  JWT_ACCESS_TTL_SECONDS: z.coerce.number().int().positive().default(900),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().positive().default(30),
  INVITE_TTL_HOURS: z.coerce.number().int().positive().default(72),
  // Quem pode informar o IP do visitante via X-Forwarded-For (servidor SSR,
  // proxy). Valores do Express: "loopback", lista de IPs/sub-redes, número de saltos.
  TRUST_PROXY: z.string().default('loopback').transform(parseTrustProxy),
  // Segredo compartilhado com o SSR da vitrine para repassar o IP do
  // visitante (x-client-ip) quando o X-Forwarded-For não é confiável (Vercel).
  INTERNAL_API_SECRET: optional(z.string().min(32)),
  // Requisições por minuto por IP (geral); rotas de login usam limite próprio.
  RATE_LIMIT_PER_MINUTE: z.coerce.number().int().positive().default(120),
  // "local": grava imagens em disco pela própria API (dev/demonstração sem
  // Docker). Recusado em produção.
  STORAGE_DRIVER: z.enum(['s3', 'local']).default('s3'),
  LOCAL_STORAGE_DIR: z.string().min(1).default('tmp/storage'),
  // URL pública dos arquivos no modo local. Padrão: http://localhost:<API_PORT>/api/dev-storage
  LOCAL_STORAGE_PUBLIC_URL: optional(z.url()),
  S3_ENDPOINT: z.url(),
  S3_REGION: z.string().min(1),
  S3_ACCESS_KEY: z.string().min(1),
  S3_SECRET_KEY: z.string().min(1),
  S3_BUCKET: z.string().min(1),
  // URL pública dos objetos (CDN ou bucket público), sem barra final.
  S3_PUBLIC_URL: z.url(),
  S3_FORCE_PATH_STYLE: z
    .enum(['true', 'false'])
    .default('true')
    .transform((value) => value === 'true'),
  SMTP_HOST: z.string().min(1),
  SMTP_PORT: z.coerce.number().int().positive(),
  // Grava e-mails como JSON nesta pasta em vez de enviar (dev sem Docker e
  // testes de navegador). Recusado em produção.
  MAIL_OUTBOX_DIR: optional(z.string()),
  SMTP_USER: optional(z.string()),
  SMTP_PASSWORD: optional(z.string()),
  MAIL_FROM: z
    .string()
    .min(3)
    .default('GESTORMOOV <nao-responda@showcase.test>'),
  // URLs dos painéis, usadas em links de e-mail.
  MASTER_ADMIN_URL: z.url().default('http://localhost:4200'),
  STORE_ADMIN_URL: z.url().default('http://localhost:4300'),
  PLATFORM_BASE_DOMAIN: z.string().min(1).default('localhost'),
  // Como montar a URL canônica das vitrines: <esquema>://<domínio principal>[:porta].
  STOREFRONT_ORIGIN_SCHEME: z.enum(['http', 'https']).default('https'),
  STOREFRONT_ORIGIN_PORT: z.coerce.number().int().positive().optional(),
  // Destino do CNAME que lojas configuram para domínio próprio.
  STOREFRONT_CNAME_TARGET: optional(z.string().min(1)),
  // IP para o registro A do domínio raiz (loja.com.br), que não aceita CNAME.
  STOREFRONT_APEX_IP: optional(z.ipv4()),
  // Vercel: domínios próprios são adicionados ao projeto da vitrine, que
  // emite o SSL. Sem token, nada é enviado (só log).
  VERCEL_TOKEN: optional(z.string()),
  VERCEL_STOREFRONT_PROJECT_ID: optional(z.string()),
  VERCEL_TEAM_ID: optional(z.string()),
  // Reverificação automática de domínios pendentes (cron); desligada em testes.
  // Agenda dos jobs (domínios, limpeza LGPD) no próprio processo. "off" em
  // serverless: lá o Vercel Cron chama GET /api/internal/jobs/run.
  JOBS_CRON: z.string().default('*/10 * * * *'),
  // Segredo da rota de jobs (o Vercel Cron envia "Authorization: Bearer <CRON_SECRET>").
  // Sem ele a rota fica desligada.
  CRON_SECRET: optional(z.string().min(16)),
  // LGPD: por quanto tempo guardar leads e eventos anônimos da vitrine.
  LEAD_RETENTION_MONTHS: z.coerce.number().int().positive().default(24),
  EVENT_RETENTION_MONTHS: z.coerce.number().int().positive().default(13),
  // Por quantas horas um domínio pendente continua sendo reverificado.
  DOMAIN_VERIFICATION_WINDOW_HOURS: z.coerce
    .number()
    .int()
    .positive()
    .default(72),
  CORS_ORIGINS: z
    .string()
    .default('')
    .transform((value) =>
      value
        .split(',')
        .map((origin) => origin.trim())
        .filter(Boolean),
    ),
});

export type Env = z.infer<typeof envSchema>;

export function validateEnv(config: Record<string, unknown>): Env {
  const result = envSchema.safeParse(config);
  if (!result.success) {
    throw new Error(
      `Variáveis de ambiente inválidas:\n${z.prettifyError(result.error)}`,
    );
  }
  if (result.data.NODE_ENV === 'production' && result.data.MAIL_OUTBOX_DIR) {
    throw new Error('MAIL_OUTBOX_DIR não pode ser usado em produção');
  }
  if (
    result.data.NODE_ENV === 'production' &&
    result.data.STORAGE_DRIVER === 'local'
  ) {
    throw new Error('STORAGE_DRIVER=local não pode ser usado em produção');
  }
  return result.data;
}

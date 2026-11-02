import { z } from 'zod';

export const envSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),
  API_PORT: z.coerce.number().int().positive().default(3000),
  LOG_LEVEL: z
    .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
    .default('info'),
  DATABASE_URL: z.url(),
  JWT_ACCESS_SECRET: z.string().min(32),
  JWT_ACCESS_TTL_SECONDS: z.coerce.number().int().positive().default(900),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().positive().default(30),
  INVITE_TTL_HOURS: z.coerce.number().int().positive().default(72),
  // Quem pode informar o IP do visitante via X-Forwarded-For (servidor SSR,
  // proxy). Valores do Express: "loopback", lista de IPs/sub-redes, número de saltos.
  TRUST_PROXY: z.string().default('loopback'),
  // Requisições por minuto por IP (geral); rotas de login usam limite próprio.
  RATE_LIMIT_PER_MINUTE: z.coerce.number().int().positive().default(120),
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
  SMTP_USER: z.string().optional(),
  SMTP_PASSWORD: z.string().optional(),
  MAIL_FROM: z.string().min(3).default('Showcase <nao-responda@showcase.test>'),
  // URLs dos painéis, usadas em links de e-mail.
  MASTER_ADMIN_URL: z.url().default('http://localhost:4200'),
  STORE_ADMIN_URL: z.url().default('http://localhost:4300'),
  PLATFORM_BASE_DOMAIN: z.string().min(1).default('localhost'),
  // Como montar a URL canônica das vitrines: <esquema>://<domínio principal>[:porta].
  STOREFRONT_ORIGIN_SCHEME: z.enum(['http', 'https']).default('https'),
  STOREFRONT_ORIGIN_PORT: z.coerce.number().int().positive().optional(),
  // Destino do CNAME que lojas configuram para domínio próprio.
  STOREFRONT_CNAME_TARGET: z.string().min(1).optional(),
  // Reverificação automática de domínios pendentes (cron); desligada em testes.
  DOMAIN_VERIFICATION_CRON: z.string().default('*/10 * * * *'),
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
  return result.data;
}

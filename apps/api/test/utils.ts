import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AppModule } from '../src/app/app.module';
import { configureApp } from '../src/app/configure-app';
import { PrismaService } from '../src/database/prisma.service';
import type { SessionView } from '../src/modules/auth/auth.service';

export const PASSWORD = process.env['SEED_DEFAULT_PASSWORD'] ?? 'showcase-dev';

/** Usuários criados por prisma/seed.ts. */
export const USERS = {
  superAdmin: process.env['SEED_SUPER_ADMIN_EMAIL'] ?? 'admin@showcase.test',
  voltAdmin: 'admin@voltmotos.test',
  voltOperator: 'vendas@voltmotos.test',
  ecoAdmin: 'admin@ecoscooters.test',
} as const;

export async function createApp(): Promise<INestApplication<App>> {
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();
  const app = moduleRef.createNestApplication<INestApplication<App>>({
    logger: false,
  });
  configureApp(app);
  await app.init();
  return app;
}

export interface LoggedIn {
  session: SessionView;
  token: string;
  /** Cabeçalho Cookie com o refresh token. */
  cookie: string;
}

export function refreshCookieFrom(res: request.Response): string {
  const raw = res.headers['set-cookie'] as unknown as string[] | undefined;
  const cookie = raw?.find((c) => c.startsWith('refresh_token='));
  if (!cookie) throw new Error('Resposta sem cookie de refresh');
  return cookie.split(';')[0];
}

export async function login(
  app: INestApplication<App>,
  email: string,
  password = PASSWORD,
): Promise<LoggedIn> {
  const res = await request(app.getHttpServer())
    .post('/api/auth/login')
    .send({ email, password })
    .expect(200);
  const session = res.body as SessionView;
  return {
    session,
    token: session.accessToken,
    cookie: refreshCookieFrom(res),
  };
}

export function prisma(app: INestApplication<App>): PrismaService {
  return app.get(PrismaService);
}

export async function tenantIdBySlug(
  app: INestApplication<App>,
  slug: string,
): Promise<string> {
  const tenant = await prisma(app).tenant.findUniqueOrThrow({
    where: { slug },
    select: { id: true },
  });
  return tenant.id;
}

import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AppModule } from '../src/app/app.module';
import { configureApp } from '../src/app/configure-app';
import { PrismaService } from '../src/database/prisma.service';
import type { SessionView } from '../src/modules/auth/auth.service';
import { DnsResolver } from '../src/modules/domains/dns-resolver';
import { MailMessage, MailService } from '../src/modules/mail/mail.service';

/** DNS em memória: o teste define os registros TXT de cada nome. */
export class FakeDnsResolver extends DnsResolver {
  readonly records = new Map<string, string[]>();
  failing = false;

  async txt(name: string): Promise<string[]> {
    if (this.failing)
      throw Object.assign(new Error('timeout'), { code: 'ETIMEOUT' });
    return this.records.get(name) ?? [];
  }
}

/** Substitui o SMTP nos testes: guarda as mensagens em memória. */
export class FakeMailService {
  readonly sent: MailMessage[] = [];

  async send(message: MailMessage): Promise<void> {
    this.sent.push(message);
  }

  lastTo(email: string): MailMessage | undefined {
    return [...this.sent].reverse().find((m) => m.to === email);
  }
}

/** Extrai o token do link de convite (`...#token=<token>`). */
export function inviteTokenFrom(message: MailMessage | undefined): string {
  if (!message) throw new Error('Nenhum e-mail enviado');
  const match = /#token=([\w-]+)/.exec(message.text);
  if (!match) throw new Error('E-mail sem link de convite');
  return match[1];
}

export const PASSWORD = process.env['SEED_DEFAULT_PASSWORD'] ?? 'showcase-dev';

/** Usuários criados por prisma/seed.ts. */
export const USERS = {
  superAdmin: process.env['SEED_SUPER_ADMIN_EMAIL'] ?? 'admin@showcase.test',
  voltAdmin: 'admin@voltmotos.test',
  voltOperator: 'vendas@voltmotos.test',
  ecoAdmin: 'admin@ecoscooters.test',
} as const;

export async function createApp(
  mail: FakeMailService = new FakeMailService(),
  dns: FakeDnsResolver = new FakeDnsResolver(),
): Promise<INestApplication<App>> {
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  })
    .overrideProvider(MailService)
    .useValue(mail)
    .overrideProvider(DnsResolver)
    .useValue(dns)
    .compile();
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

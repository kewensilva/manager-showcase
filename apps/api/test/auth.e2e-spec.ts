import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types';
import { UserStatus } from '../src/generated/prisma/enums';
import {
  PASSWORD,
  USERS,
  createApp,
  login,
  prisma,
  refreshCookieFrom,
  tenantIdBySlug,
} from './utils';

describe('Autenticação (e2e)', () => {
  let app: INestApplication<App>;
  let http: ReturnType<typeof request>;

  beforeAll(async () => {
    app = await createApp();
    http = request(app.getHttpServer());
  });

  afterAll(() => app.close());

  describe('login', () => {
    it('retorna sessão, lojas do usuário e cookie httpOnly', async () => {
      const res = await http
        .post('/api/auth/login')
        .send({ email: USERS.voltAdmin.toUpperCase(), password: PASSWORD })
        .expect(200);

      expect(res.body.accessToken).toEqual(expect.any(String));
      expect(res.body.user.email).toBe(USERS.voltAdmin);
      expect(res.body.memberships).toEqual([
        expect.objectContaining({
          tenantSlug: 'volt-motos',
          role: 'STORE_ADMIN',
        }),
      ]);
      expect(res.body.activeTenantId).toBe(res.body.memberships[0].tenantId);

      const cookie = (res.headers['set-cookie'] as unknown as string[])[0];
      expect(cookie).toMatch(/HttpOnly/);
      expect(cookie).toMatch(/SameSite=Strict/);
      expect(cookie).toMatch(/Path=\/api\/auth/);
    });

    it('Super Admin entra sem loja ativa', async () => {
      const { session } = await login(app, USERS.superAdmin);
      expect(session.user.platformRole).toBe('SUPER_ADMIN');
      expect(session.memberships).toEqual([]);
      expect(session.activeTenantId).toBeNull();
    });

    it('rejeita senha errada e e-mail inexistente com a mesma mensagem', async () => {
      const wrong = await http
        .post('/api/auth/login')
        .send({ email: USERS.voltAdmin, password: 'senha-errada-123' })
        .expect(401);
      const missing = await http
        .post('/api/auth/login')
        .send({ email: 'ninguem@x.test', password: 'senha-errada-123' })
        .expect(401);
      expect(wrong.body.message).toBe(missing.body.message);
    });

    it('rejeita login pedindo loja da qual não é membro', async () => {
      const ecoId = await tenantIdBySlug(app, 'eco-scooters');
      await http
        .post('/api/auth/login')
        .send({ email: USERS.voltAdmin, password: PASSWORD, tenantId: ecoId })
        .expect(403);
    });

    it('valida o corpo', async () => {
      await http
        .post('/api/auth/login')
        .send({ email: 'invalido', password: PASSWORD, extra: true })
        .expect(400);
    });
  });

  describe('rotas protegidas', () => {
    it('exigem token', async () => {
      await http.get('/api/auth/me').expect(401);
      await http.get('/api/store/products').expect(401);
    });

    it('rejeitam token adulterado', async () => {
      const { token } = await login(app, USERS.voltAdmin);
      await http
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${token}x`)
        .expect(401);
    });

    it('/auth/me devolve o usuário e a loja ativa', async () => {
      const { token, session } = await login(app, USERS.voltOperator);
      const res = await http
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);
      expect(res.body.user.email).toBe(USERS.voltOperator);
      expect(res.body.activeTenantId).toBe(session.activeTenantId);
      expect(res.body).not.toHaveProperty('accessToken');
    });

    it('/health continua público', async () => {
      await http.get('/api/health').expect(200);
    });
  });

  describe('refresh token', () => {
    it('rotaciona e emite novo access token', async () => {
      const { cookie } = await login(app, USERS.voltAdmin);
      const res = await http
        .post('/api/auth/refresh')
        .set('Cookie', cookie)
        .expect(200);
      expect(res.body.accessToken).toEqual(expect.any(String));
      expect(refreshCookieFrom(res)).not.toBe(cookie);
    });

    it('reuso de token rotacionado revoga a sessão inteira', async () => {
      const { cookie: first } = await login(app, USERS.voltAdmin);
      const rotated = await http
        .post('/api/auth/refresh')
        .set('Cookie', first)
        .expect(200);
      const second = refreshCookieFrom(rotated);

      // Atacante reapresenta o token antigo.
      await http.post('/api/auth/refresh').set('Cookie', first).expect(401);
      // O token legítimo mais recente também deixa de valer.
      await http.post('/api/auth/refresh').set('Cookie', second).expect(401);
    });

    it('logout revoga a sessão', async () => {
      const { cookie } = await login(app, USERS.voltAdmin);
      await http.post('/api/auth/logout').set('Cookie', cookie).expect(204);
      await http.post('/api/auth/refresh').set('Cookie', cookie).expect(401);
    });

    it('sem cookie retorna 401', async () => {
      await http.post('/api/auth/refresh').expect(401);
    });

    it('usuário bloqueado perde o refresh e o acesso à loja', async () => {
      const email = USERS.voltOperator;
      const { cookie, token } = await login(app, email);
      const db = prisma(app);
      await db.user.update({
        where: { email },
        data: { status: UserStatus.BLOCKED },
      });
      try {
        await http.post('/api/auth/refresh').set('Cookie', cookie).expect(401);
        // O access token ainda é válido por assinatura, mas o guard confere o banco.
        await http
          .get('/api/store/products')
          .set('Authorization', `Bearer ${token}`)
          .expect(403);
        await http
          .post('/api/auth/login')
          .send({ email, password: PASSWORD })
          .expect(403);
      } finally {
        await db.user.update({
          where: { email },
          data: { status: UserStatus.ACTIVE },
        });
      }
    });
  });
});

import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types';
import { TenantPrismaService } from '../src/database/tenant-prisma.service';
import { TenantContextMissingError } from '../src/database/tenant-scope';
import { LeadStatus, ProductStatus } from '../src/generated/prisma/enums';
import { USERS, createApp, login, prisma, tenantIdBySlug } from './utils';

/**
 * Teste de isolamento prioritário (seção 19 do .CLAUDE.md): duas lojas na
 * mesma infraestrutura, sem acesso cruzado.
 */
describe('Isolamento entre lojas (e2e)', () => {
  let app: INestApplication<App>;
  let http: ReturnType<typeof request>;
  let voltId: string;
  let ecoId: string;
  let voltToken: string;
  let voltCookie: string;
  let ecoProductId: string;
  let ecoLeadId: string;

  const asVolt = (req: request.Test) =>
    req.set('Authorization', `Bearer ${voltToken}`);

  beforeAll(async () => {
    app = await createApp();
    http = request(app.getHttpServer());
    voltId = await tenantIdBySlug(app, 'volt-motos');
    ecoId = await tenantIdBySlug(app, 'eco-scooters');

    const volt = await login(app, USERS.voltAdmin);
    voltToken = volt.token;
    voltCookie = volt.cookie;

    const db = prisma(app);
    ecoProductId = (
      await db.product.findFirstOrThrow({ where: { tenantId: ecoId } })
    ).id;
    ecoLeadId = (await db.lead.findFirstOrThrow({ where: { tenantId: ecoId } }))
      .id;
  });

  afterAll(() => app.close());

  describe('produtos', () => {
    it('lista só produtos da própria loja', async () => {
      const res = await asVolt(http.get('/api/store/products')).expect(200);
      const expected = await prisma(app).product.count({
        where: { tenantId: voltId, status: { not: ProductStatus.ARCHIVED } },
      });
      expect(res.body.total).toBe(expected);
      expect(res.body.items.length).toBeGreaterThan(0);
      for (const product of res.body.items)
        expect(product.tenantId).toBe(voltId);
    });

    it('filtro por status continua restrito à loja', async () => {
      const res = await asVolt(
        http.get('/api/store/products').query({ status: ProductStatus.ACTIVE }),
      ).expect(200);
      expect(res.body.items.length).toBeGreaterThan(0);
      for (const product of res.body.items)
        expect(product.tenantId).toBe(voltId);
    });

    it('não lê produto de outra loja pelo id', async () => {
      await asVolt(http.get(`/api/store/products/${ecoProductId}`)).expect(404);
    });

    it('não altera produto de outra loja', async () => {
      const before = await prisma(app).product.findUniqueOrThrow({
        where: { id: ecoProductId },
      });
      await asVolt(
        http
          .patch(`/api/store/products/${ecoProductId}/status`)
          .send({ status: ProductStatus.ARCHIVED }),
      ).expect(404);
      const after = await prisma(app).product.findUniqueOrThrow({
        where: { id: ecoProductId },
      });
      expect(after.status).toBe(before.status);
    });

    it('altera produto da própria loja e audita', async () => {
      const own = await prisma(app).product.findFirstOrThrow({
        where: { tenantId: voltId, status: ProductStatus.DRAFT },
      });
      const res = await asVolt(
        http
          .patch(`/api/store/products/${own.id}/status`)
          .send({ status: ProductStatus.ACTIVE }),
      ).expect(200);
      expect(res.body.status).toBe(ProductStatus.ACTIVE);

      const log = await prisma(app).auditLog.findFirst({
        where: { action: 'product.status.update', entityId: own.id },
      });
      expect(log).toMatchObject({ tenantId: voltId });
      expect(log?.actorUserId).toEqual(expect.any(String));

      // Restaura o rascunho do seed para não afetar outros testes.
      await asVolt(
        http
          .patch(`/api/store/products/${own.id}/status`)
          .send({ status: ProductStatus.DRAFT }),
      ).expect(200);
    });
  });

  describe('leads', () => {
    it('lista só leads da própria loja', async () => {
      const res = await asVolt(http.get('/api/store/leads')).expect(200);
      const expected = await prisma(app).lead.count({
        where: { tenantId: voltId },
      });
      expect(res.body.total).toBe(expected);
      expect(expected).toBeGreaterThan(0);
      for (const lead of res.body.items) expect(lead.tenantId).toBe(voltId);
    });

    it('não altera lead de outra loja', async () => {
      await asVolt(
        http
          .patch(`/api/store/leads/${ecoLeadId}/status`)
          .send({ status: LeadStatus.LOST }),
      ).expect(404);
      const lead = await prisma(app).lead.findUniqueOrThrow({
        where: { id: ecoLeadId },
      });
      expect(lead.status).not.toBe(LeadStatus.LOST);
    });
  });

  describe('troca de loja', () => {
    it('não permite ativar loja da qual não é membro', async () => {
      await asVolt(
        http
          .post('/api/auth/switch-tenant')
          .set('Cookie', voltCookie)
          .send({ tenantId: ecoId }),
      ).expect(403);
    });

    it('não aceita tenant enviado pelo cliente fora do fluxo de sessão', async () => {
      // Parâmetros extras não são aceitos (forbidNonWhitelisted) e nunca
      // influenciam o escopo: o tenant vem só da sessão.
      await asVolt(
        http.get('/api/store/products').query({ tenantId: ecoId }),
      ).expect(400);
      const res = await asVolt(
        http.get('/api/store/products').set('X-Tenant-Id', ecoId),
      ).expect(200);
      for (const product of res.body.items)
        expect(product.tenantId).toBe(voltId);
    });

    it('usuário de duas lojas troca a loja ativa e passa a ver só a nova', async () => {
      const db = prisma(app);
      const user = await db.user.findUniqueOrThrow({
        where: { email: USERS.voltOperator },
      });
      await db.membership.create({
        data: { userId: user.id, tenantId: ecoId, role: 'STORE_OPERATOR' },
      });
      try {
        const { token, cookie, session } = await login(app, USERS.voltOperator);
        expect(session.memberships).toHaveLength(2);
        expect(session.activeTenantId).toBe(voltId);

        const switched = await http
          .post('/api/auth/switch-tenant')
          .set('Authorization', `Bearer ${token}`)
          .set('Cookie', cookie)
          .send({ tenantId: ecoId })
          .expect(200);
        expect(switched.body.activeTenantId).toBe(ecoId);

        const products = await http
          .get('/api/store/products')
          .set('Authorization', `Bearer ${switched.body.accessToken}`)
          .expect(200);
        for (const product of products.body.items) {
          expect(product.tenantId).toBe(ecoId);
        }

        // O refresh mantém a loja escolhida.
        const refreshed = await http
          .post('/api/auth/refresh')
          .set('Cookie', cookie)
          .expect(200);
        expect(refreshed.body.activeTenantId).toBe(ecoId);
      } finally {
        await db.membership.deleteMany({
          where: { userId: user.id, tenantId: ecoId },
        });
      }
    });
  });

  describe('perfis sem loja', () => {
    it('Super Admin não acessa rotas de loja sem loja selecionada', async () => {
      const { token } = await login(app, USERS.superAdmin);
      await http
        .get('/api/store/products')
        .set('Authorization', `Bearer ${token}`)
        .expect(403);
    });
  });

  describe('cliente Prisma com escopo', () => {
    it('falha fora de um contexto de loja', async () => {
      const db = app.get(TenantPrismaService);
      await expect(db.client.product.findMany()).rejects.toBeInstanceOf(
        TenantContextMissingError,
      );
    });

    it('runInTenant restringe às linhas da loja', async () => {
      const db = app.get(TenantPrismaService);
      const products = await db.runInTenant(ecoId, () =>
        db.client.product.findMany(),
      );
      expect(products).toHaveLength(
        await prisma(app).product.count({ where: { tenantId: ecoId } }),
      );
      for (const product of products) expect(product.tenantId).toBe(ecoId);
    });
  });
});

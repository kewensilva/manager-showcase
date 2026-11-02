import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types';
import {
  FakeMailService,
  USERS,
  createApp,
  inviteTokenFrom,
  login,
  prisma,
  tenantIdBySlug,
} from './utils';

describe('Master Admin (e2e)', () => {
  let app: INestApplication<App>;
  let http: ReturnType<typeof request>;
  const mail = new FakeMailService();
  let adminToken: string;
  let adminId: string;

  const asAdmin = (req: request.Test) =>
    req.set('Authorization', `Bearer ${adminToken}`);

  beforeAll(async () => {
    app = await createApp(mail);
    http = request(app.getHttpServer());
    const { token, session } = await login(app, USERS.superAdmin);
    adminToken = token;
    adminId = session.user.id;
  });

  afterAll(() => app.close());

  describe('autorização', () => {
    it.each([
      ['get', '/api/admin/tenants'],
      ['get', '/api/admin/dashboard'],
      ['get', '/api/admin/users'],
      ['get', '/api/admin/audit-logs'],
      ['post', '/api/admin/tenants'],
    ] as const)('lojista recebe 403 em %s %s', async (method, path) => {
      const { token } = await login(app, USERS.voltAdmin);
      await http[method](path)
        .set('Authorization', `Bearer ${token}`)
        .send({})
        .expect(403);
    });

    it('sem token recebe 401', async () => {
      await http.get('/api/admin/tenants').expect(401);
    });
  });

  describe('fluxo de cadastro de loja (seção 13)', () => {
    let tenantId: string;

    it('1–2. cadastra a loja com dados comerciais', async () => {
      const res = await asAdmin(
        http.post('/api/admin/tenants').send({
          name: 'Elétrica São João',
          legalName: 'Elétrica São João Ltda',
          document: '12.345.678/0001-90',
        }),
      ).expect(201);
      tenantId = res.body.id;
      expect(res.body).toMatchObject({
        slug: 'eletrica-sao-joao',
        status: 'PENDING',
        document: '12345678000190',
      });

      await asAdmin(
        http.put(`/api/admin/tenants/${tenantId}/settings`).send({
          whatsappNumber: '+55 (11) 98888-7777',
          city: 'São Paulo',
          state: 'SP',
        }),
      ).expect(200);

      const detail = await asAdmin(
        http.get(`/api/admin/tenants/${tenantId}`),
      ).expect(200);
      expect(detail.body.storefront.status).toBe('DRAFT');
      expect(detail.body.settings.whatsappNumber).toBe('5511988887777');
      expect(detail.body.domains).toEqual([
        expect.objectContaining({
          hostname: 'eletrica-sao-joao.localhost',
          type: 'SUBDOMAIN',
          isPrimary: true,
          status: 'ACTIVE',
        }),
      ]);
    });

    it('rejeita slug repetido ou reservado', async () => {
      await asAdmin(
        http
          .post('/api/admin/tenants')
          .send({ name: 'Outra', slug: 'volt-motos' }),
      ).expect(409);
      await asAdmin(
        http.post('/api/admin/tenants').send({ name: 'Admin', slug: 'admin' }),
      ).expect(400);
    });

    it('3. seleciona um dos três templates', async () => {
      const templates = await asAdmin(http.get('/api/admin/templates')).expect(
        200,
      );
      expect(templates.body).toHaveLength(3);
      const versionId = templates.body.find(
        (t: { key: string }) => t.key === 'bold',
      ).versions[0].id;

      const res = await asAdmin(
        http
          .put(`/api/admin/tenants/${tenantId}/storefront`)
          .send({ templateVersionId: versionId, seoTitle: 'Elétrica SJ' }),
      ).expect(200);
      expect(res.body.templateVersion.template.key).toBe('bold');
    });

    it('4. configura a identidade visual (só com arquivos da própria loja)', async () => {
      const upload = await asAdmin(
        http
          .post(`/api/admin/tenants/${tenantId}/theme/uploads`)
          .send({ kind: 'logo', contentType: 'image/png' }),
      ).expect(201);
      expect(upload.body.key).toMatch(
        new RegExp(`^tenants/${tenantId}/branding/logo/.+\\.png$`),
      );
      expect(upload.body.uploadUrl).toContain('X-Amz-Signature');

      const theme = await asAdmin(
        http.put(`/api/admin/tenants/${tenantId}/theme`).send({
          displayName: 'Elétrica SJ',
          primaryColor: '#FF6600',
          secondaryColor: '#1A1A1A',
          logoKey: upload.body.key,
        }),
      ).expect(200);
      expect(theme.body.logoUrl).toContain(upload.body.key);

      const voltId = await tenantIdBySlug(app, 'volt-motos');
      await asAdmin(
        http.put(`/api/admin/tenants/${tenantId}/theme`).send({
          displayName: 'Elétrica SJ',
          primaryColor: '#FF6600',
          secondaryColor: '#1A1A1A',
          logoKey: `tenants/${voltId}/branding/logo.png`,
        }),
      ).expect(400);

      await asAdmin(
        http.put(`/api/admin/tenants/${tenantId}/theme`).send({
          displayName: 'Elétrica SJ',
          primaryColor: 'laranja',
          secondaryColor: '#1A1A1A',
        }),
      ).expect(400);
    });

    it('define a assinatura e substitui a anterior', async () => {
      const plans = await asAdmin(http.get('/api/admin/plans')).expect(200);
      const planId = plans.body[0].id;
      await asAdmin(
        http
          .put(`/api/admin/tenants/${tenantId}/subscription`)
          .send({ planId, status: 'TRIAL' }),
      ).expect(200);
      const res = await asAdmin(
        http
          .put(`/api/admin/tenants/${tenantId}/subscription`)
          .send({ planId, status: 'ACTIVE' }),
      ).expect(200);
      expect(res.body.status).toBe('ACTIVE');

      const all = await prisma(app).subscription.findMany({
        where: { tenantId },
        orderBy: { createdAt: 'asc' },
      });
      expect(all.map((s) => s.status)).toEqual(['CANCELED', 'ACTIVE']);
    });

    it('6. convida o proprietário por e-mail e ele acessa só esta loja', async () => {
      const email = 'dono@eletricasj.test';
      await asAdmin(
        http
          .post(`/api/admin/tenants/${tenantId}/invites`)
          .send({ email, role: 'STORE_ADMIN' }),
      ).expect(201);

      const message = mail.lastTo(email);
      expect(message?.subject).toContain('Elétrica São João');
      expect(message?.text).toContain('http://localhost:4300/convite#token=');

      const members = await asAdmin(
        http.get(`/api/admin/tenants/${tenantId}/members`),
      ).expect(200);
      expect(members.body.invites).toEqual([
        expect.objectContaining({ email, role: 'STORE_ADMIN' }),
      ]);

      await http
        .post('/api/auth/invites/accept')
        .send({
          token: inviteTokenFrom(message),
          name: 'Dono da Loja',
          password: 'senha-do-dono-123',
        })
        .expect(200);

      const owner = await login(app, email, 'senha-do-dono-123');
      expect(owner.session.activeTenantId).toBe(tenantId);
      const products = await http
        .get('/api/store/products')
        .set('Authorization', `Bearer ${owner.token}`)
        .expect(200);
      expect(products.body.items).toEqual([]);
    });

    it('ativa, suspende e reativa respeitando as transições', async () => {
      const set = (status: string) =>
        asAdmin(
          http.patch(`/api/admin/tenants/${tenantId}/status`).send({ status }),
        );
      await set('ACTIVE').expect(200);
      const suspended = await set('SUSPENDED').expect(200);
      expect(suspended.body.suspendedAt).not.toBeNull();
      await set('PENDING').expect(400);
      const active = await set('ACTIVE').expect(200);
      expect(active.body.suspendedAt).toBeNull();
    });

    it('trocar o template não altera produtos', async () => {
      const voltId = await tenantIdBySlug(app, 'volt-motos');
      const before = await prisma(app).product.findMany({
        where: { tenantId: voltId },
        orderBy: { id: 'asc' },
      });
      const templates = await asAdmin(http.get('/api/admin/templates'));
      const versionOf = (key: string) =>
        templates.body.find((t: { key: string }) => t.key === key).versions[0]
          .id;
      const setTemplate = (key: string) =>
        asAdmin(
          http
            .put(`/api/admin/tenants/${voltId}/storefront`)
            .send({ templateVersionId: versionOf(key) }),
        ).expect(200);

      await setTemplate('modern');
      const after = await prisma(app).product.findMany({
        where: { tenantId: voltId },
        orderBy: { id: 'asc' },
      });
      expect(after).toEqual(before);
      // Restaura o template do seed para não afetar outros testes.
      await setTemplate('classic');
    });

    it('audita as ações com ator e loja', async () => {
      const res = await asAdmin(
        http.get('/api/admin/audit-logs').query({ tenantId }),
      ).expect(200);
      const actions = res.body.items.map((i: { action: string }) => i.action);
      expect(actions).toEqual(
        expect.arrayContaining([
          'tenant.create',
          'settings.update',
          'storefront.template.update',
          'theme.update',
          'subscription.update',
          'invite.create',
          'invite.accept',
          'tenant.status.update',
        ]),
      );
      const created = res.body.items.find(
        (i: { action: string }) => i.action === 'tenant.create',
      );
      expect(created).toMatchObject({
        entityId: tenantId,
        actor: expect.objectContaining({ id: adminId }),
      });
    });
  });

  describe('listagens', () => {
    it('lista e busca lojas', async () => {
      const res = await asAdmin(
        http.get('/api/admin/tenants').query({ search: 'volt' }),
      ).expect(200);
      expect(res.body.total).toBe(1);
      expect(res.body.items[0]).toMatchObject({
        slug: 'volt-motos',
        primaryHostname: 'volt-motos.localhost',
        counts: expect.objectContaining({ products: 3 }),
      });
    });

    it('loja inexistente retorna 404', async () => {
      await asAdmin(
        http.get('/api/admin/tenants/00000000-0000-7000-8000-000000000000'),
      ).expect(404);
    });

    it('dashboard traz indicadores', async () => {
      const res = await asAdmin(http.get('/api/admin/dashboard')).expect(200);
      expect(res.body.tenants.ACTIVE).toBeGreaterThanOrEqual(2);
      expect(res.body.publishedStorefronts).toBeGreaterThanOrEqual(2);
      expect(res.body.recentActivity.length).toBeGreaterThan(0);
    });
  });

  describe('usuários', () => {
    it('bloqueia e reativa usuário, encerrando suas sessões', async () => {
      const target = await login(app, USERS.ecoAdmin);
      const userId = target.session.user.id;

      await asAdmin(
        http
          .patch(`/api/admin/users/${userId}/status`)
          .send({ status: 'BLOCKED' }),
      ).expect(200);
      await http
        .post('/api/auth/refresh')
        .set('Cookie', target.cookie)
        .expect(401);

      await asAdmin(
        http
          .patch(`/api/admin/users/${userId}/status`)
          .send({ status: 'ACTIVE' }),
      ).expect(200);
      await login(app, USERS.ecoAdmin);
    });

    it('não bloqueia a si mesmo', async () => {
      await asAdmin(
        http
          .patch(`/api/admin/users/${adminId}/status`)
          .send({ status: 'BLOCKED' }),
      ).expect(400);
    });

    it('convida novo Super Admin pelo link do Master Admin', async () => {
      const email = 'novo.admin@showcase.test';
      await asAdmin(http.post('/api/admin/invites').send({ email })).expect(
        201,
      );
      const message = mail.lastTo(email);
      expect(message?.text).toContain('http://localhost:4200/convite#token=');

      await http
        .post('/api/auth/invites/accept')
        .send({
          token: inviteTokenFrom(message),
          name: 'Novo Admin',
          password: 'senha-admin-123',
        })
        .expect(200);
      const { session } = await login(app, email, 'senha-admin-123');
      expect(session.user.platformRole).toBe('SUPER_ADMIN');
    });
  });
});

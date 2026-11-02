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

const ECO_HOST = 'eco-scooters.localhost';

describe('Painel do lojista (e2e)', () => {
  let app: INestApplication<App>;
  let http: ReturnType<typeof request>;
  const mail = new FakeMailService();
  let ecoId: string;
  let adminToken: string;
  let operatorToken: string;
  let voltToken: string;

  const as = (token: string, req: request.Test) =>
    req.set('Authorization', `Bearer ${token}`);
  const asAdmin = (req: request.Test) => as(adminToken, req);

  beforeAll(async () => {
    app = await createApp(mail);
    http = request(app.getHttpServer());
    ecoId = await tenantIdBySlug(app, 'eco-scooters');
    adminToken = (await login(app, USERS.ecoAdmin)).token;
    operatorToken = (await login(app, 'loja@ecoscooters.test')).token;
    voltToken = (await login(app, USERS.voltAdmin)).token;
  });

  afterAll(() => app.close());

  describe('produtos (fluxo da seção 13)', () => {
    let productId: string;

    it('1–4. cadastra rascunho com especificações; slug gerado e único', async () => {
      const res = await asAdmin(
        http.post('/api/store/products').send({
          name: 'Eco Urban S2 Plus',
          brand: 'Eco',
          category: 'SCOOTER',
          price: 10990.5,
          specification: {
            rangeKm: 95,
            topSpeedKmh: 55,
            batteryKwh: 2.4,
            extra: [{ label: 'Garantia', value: '24 meses' }],
          },
        }),
      ).expect(201);
      productId = res.body.id;
      expect(res.body).toMatchObject({
        tenantId: ecoId,
        slug: 'eco-urban-s2-plus',
        status: 'DRAFT',
        price: '10990.5',
        specification: { rangeKm: 95, batteryKwh: '2.4' },
      });

      const twin = await asAdmin(
        http
          .post('/api/store/products')
          .send({ name: 'Eco Urban S2 Plus', category: 'SCOOTER' }),
      ).expect(201);
      expect(twin.body.slug).toBe('eco-urban-s2-plus-2');
      await asAdmin(
        http
          .patch(`/api/store/products/${twin.body.id}/status`)
          .send({ status: 'ARCHIVED' }),
      ).expect(200);
    });

    it('rascunho não aparece na vitrine', async () => {
      await http
        .get('/api/public/products/eco-urban-s2-plus')
        .set('X-Storefront-Host', ECO_HOST)
        .expect(404);
    });

    it('edita dados e especificações; recusa slug repetido', async () => {
      const res = await asAdmin(
        http.patch(`/api/store/products/${productId}`).send({
          price: null,
          description: 'Scooter urbana com bateria removível.',
          specification: { rangeKm: 100, topSpeedKmh: null },
        }),
      ).expect(200);
      expect(res.body.price).toBeNull();
      expect(res.body.specification).toMatchObject({
        rangeKm: 100,
        topSpeedKmh: null,
        batteryKwh: '2.4',
      });

      await asAdmin(
        http
          .patch(`/api/store/products/${productId}`)
          .send({ slug: 'eco-urban-s1' }),
      ).expect(409);
      await asAdmin(
        http.patch(`/api/store/products/${productId}`).send({ year: 1800 }),
      ).expect(400);
    });

    it('3. envia, ordena e remove fotos (posições contíguas, capa = primeira)', async () => {
      const upload = await asAdmin(
        http
          .post(`/api/store/products/${productId}/images/uploads`)
          .send({ contentType: 'image/jpeg' }),
      ).expect(201);
      const prefix = `tenants/${ecoId}/products/${productId}/`;
      expect(upload.body.key.startsWith(prefix)).toBe(true);

      const add = (storageKey: string) =>
        asAdmin(
          http
            .post(`/api/store/products/${productId}/images`)
            .send({ storageKey, altText: 'foto' }),
        );
      await add(`${prefix}a.jpg`).expect(201);
      await add(`${prefix}b.jpg`).expect(201);
      const third = await add(`${prefix}c.jpg`).expect(201);
      expect(
        third.body.images.map((i: { position: number }) => i.position),
      ).toEqual([0, 1, 2]);

      // Chave de outro produto ou de outra loja é recusada.
      await add(`tenants/${ecoId}/products/outro/x.jpg`).expect(400);
      await add(`${prefix}../../x.jpg`).expect(400);

      const ids: string[] = third.body.images.map((i: { id: string }) => i.id);
      const reordered = await asAdmin(
        http
          .patch(`/api/store/products/${productId}/images/order`)
          .send({ imageIds: [ids[2], ids[0], ids[1]] }),
      ).expect(200);
      expect(reordered.body.images[0].storageKey).toBe(`${prefix}c.jpg`);

      await asAdmin(
        http
          .patch(`/api/store/products/${productId}/images/order`)
          .send({ imageIds: [ids[0], ids[1]] }),
      ).expect(400);

      const removed = await asAdmin(
        http.delete(`/api/store/products/${productId}/images/${ids[2]}`),
      ).expect(200);
      expect(
        removed.body.images.map(
          (i: { storageKey: string; position: number }) => [
            i.storageKey.slice(prefix.length),
            i.position,
          ],
        ),
      ).toEqual([
        ['a.jpg', 0],
        ['b.jpg', 1],
      ]);
    });

    it('5–6. ativo aparece na vitrine da loja certa', async () => {
      await asAdmin(
        http
          .patch(`/api/store/products/${productId}/status`)
          .send({ status: 'ACTIVE' }),
      ).expect(200);

      const own = await http
        .get('/api/public/products/eco-urban-s2-plus')
        .set('X-Storefront-Host', ECO_HOST)
        .expect(200);
      expect(own.body.images).toHaveLength(2);
      expect(own.body.price).toBeNull();
      await http
        .get('/api/public/products/eco-urban-s2-plus')
        .set('X-Storefront-Host', 'volt-motos.localhost')
        .expect(404);
    });

    it('lista com busca e filtros; arquivados ficam fora por padrão', async () => {
      const search = await asAdmin(
        http.get('/api/store/products').query({ search: 's2 plus' }),
      ).expect(200);
      expect(search.body.items.map((p: { slug: string }) => p.slug)).toEqual([
        'eco-urban-s2-plus',
      ]);
      expect(search.body.items[0]).toMatchObject({ imagesCount: 2 });

      const archived = await asAdmin(
        http.get('/api/store/products').query({ status: 'ARCHIVED' }),
      ).expect(200);
      expect(
        archived.body.items.map((p: { slug: string }) => p.slug),
      ).toContain('eco-urban-s2-plus-2');
    });

    it('outra loja não vê nem altera o produto ou as fotos', async () => {
      await as(voltToken, http.get(`/api/store/products/${productId}`)).expect(
        404,
      );
      await as(
        voltToken,
        http
          .patch(`/api/store/products/${productId}`)
          .send({ name: 'Invadido' }),
      ).expect(404);
      await as(
        voltToken,
        http
          .post(`/api/store/products/${productId}/images/uploads`)
          .send({ contentType: 'image/png' }),
      ).expect(404);
    });

    it('respeita o limite de produtos do plano', async () => {
      const db = prisma(app);
      const subscription = await db.subscription.findFirstOrThrow({
        where: { tenantId: ecoId, status: { in: ['TRIAL', 'ACTIVE'] } },
        include: { plan: true },
      });
      const used = await db.product.count({
        where: { tenantId: ecoId, status: { not: 'ARCHIVED' } },
      });
      const original = subscription.plan.maxProducts;
      await db.plan.update({
        where: { id: subscription.planId },
        data: { maxProducts: used },
      });
      try {
        const res = await asAdmin(
          http
            .post('/api/store/products')
            .send({ name: 'Excedente', category: 'OTHER' }),
        ).expect(403);
        expect(res.body.message).toContain(`até ${used} produtos`);
        // Desarquivar também conta no limite.
        const archived = await db.product.findFirstOrThrow({
          where: { tenantId: ecoId, status: 'ARCHIVED' },
        });
        await asAdmin(
          http
            .patch(`/api/store/products/${archived.id}/status`)
            .send({ status: 'DRAFT' }),
        ).expect(403);
      } finally {
        await db.plan.update({
          where: { id: subscription.planId },
          data: { maxProducts: original },
        });
      }
    });

    it('operador também gerencia produtos', async () => {
      await as(
        operatorToken,
        http.patch(`/api/store/products/${productId}`).send({ featured: true }),
      ).expect(200);
    });
  });

  describe('leads', () => {
    it('lista com contagem por status, busca por telefone e muda status', async () => {
      const lead = await prisma(app).lead.create({
        data: {
          tenantId: ecoId,
          name: 'Cliente Painel',
          phone: '21966665555',
          source: 'CONTACT_FORM',
          consentAt: new Date(),
        },
      });
      const list = await as(
        operatorToken,
        http.get('/api/store/leads').query({ search: '(21) 96666' }),
      ).expect(200);
      expect(list.body.items.map((l: { id: string }) => l.id)).toEqual([
        lead.id,
      ]);
      expect(list.body.byStatus.NEW).toBeGreaterThan(0);

      const updated = await as(
        operatorToken,
        http
          .patch(`/api/store/leads/${lead.id}/status`)
          .send({ status: 'NEGOTIATING' }),
      ).expect(200);
      expect(updated.body.status).toBe('NEGOTIATING');

      await as(voltToken, http.get(`/api/store/leads/${lead.id}`)).expect(404);
    });
  });

  describe('visão geral', () => {
    it('mostra vitrine, plano, uso e indicadores', async () => {
      const res = await as(
        operatorToken,
        http.get('/api/store/overview'),
      ).expect(200);
      expect(res.body).toMatchObject({
        store: { name: 'Eco Scooters' },
        storefront: { status: 'PUBLISHED', url: `http://${ECO_HOST}:4000` },
        plan: { planName: 'Básico' },
      });
      expect(res.body.products.ACTIVE).toBeGreaterThan(0);
      expect(typeof res.body.whatsappClicksLast30Days).toBe('number');
    });
  });

  describe('dados comerciais e equipe (só administradores)', () => {
    it('operador recebe 403', async () => {
      await as(operatorToken, http.get('/api/store/settings')).expect(403);
      await as(operatorToken, http.put('/api/store/settings').send({})).expect(
        403,
      );
      await as(operatorToken, http.get('/api/store/team')).expect(403);
      await as(
        operatorToken,
        http
          .post('/api/store/team/invites')
          .send({ email: 'x@x.test', role: 'STORE_OPERATOR' }),
      ).expect(403);
    });

    it('administrador edita os dados comerciais', async () => {
      const res = await asAdmin(
        http
          .put('/api/store/settings')
          .send({ phone: '(21) 3333-4444', about: 'Nova descrição' }),
      ).expect(200);
      expect(res.body).toMatchObject({
        tenantId: ecoId,
        about: 'Nova descrição',
      });
    });

    it('convida, aceita e remove um operador', async () => {
      const email = 'novo.operador@ecoscooters.test';
      await asAdmin(
        http
          .post('/api/store/team/invites')
          .send({ email, role: 'STORE_OPERATOR' }),
      ).expect(201);
      await http
        .post('/api/auth/invites/accept')
        .send({
          token: inviteTokenFrom(mail.lastTo(email)),
          name: 'Novo Operador',
          password: 'senha-operador-123',
        })
        .expect(200);

      const team = await asAdmin(http.get('/api/store/team')).expect(200);
      const member = team.body.members.find(
        (m: { user: { email: string } }) => m.user.email === email,
      );
      expect(member.role).toBe('STORE_OPERATOR');

      await asAdmin(
        http.delete(`/api/store/team/members/${member.user.id}`),
      ).expect(204);
      const after = await asAdmin(http.get('/api/store/team')).expect(200);
      expect(
        after.body.members.some(
          (m: { user: { email: string } }) => m.user.email === email,
        ),
      ).toBe(false);
    });

    it('a loja nunca fica sem administrador e ninguém remove a si mesmo', async () => {
      const team = await asAdmin(http.get('/api/store/team')).expect(200);
      const admin = team.body.members.find(
        (m: { user: { email: string } }) => m.user.email === USERS.ecoAdmin,
      );
      await asAdmin(
        http.delete(`/api/store/team/members/${admin.user.id}`),
      ).expect(400);
      await asAdmin(
        http
          .patch(`/api/store/team/members/${admin.user.id}`)
          .send({ role: 'STORE_OPERATOR' }),
      ).expect(400);
    });

    it('respeita o limite de usuários do plano', async () => {
      const db = prisma(app);
      const subscription = await db.subscription.findFirstOrThrow({
        where: { tenantId: ecoId, status: { in: ['TRIAL', 'ACTIVE'] } },
      });
      const plan = await db.plan.findUniqueOrThrow({
        where: { id: subscription.planId },
      });
      await db.plan.update({ where: { id: plan.id }, data: { maxUsers: 1 } });
      try {
        await asAdmin(
          http
            .post('/api/store/team/invites')
            .send({ email: 'limite@x.test', role: 'STORE_OPERATOR' }),
        ).expect(403);
      } finally {
        await db.plan.update({
          where: { id: plan.id },
          data: { maxUsers: plan.maxUsers },
        });
      }
    });
  });
});

import { INestApplication } from '@nestjs/common';
import {
  type ConfigurationSnapshot,
  type ProductDetailView,
  buildConfiguration,
} from '@manager-showcase/shared/contracts';
import request from 'supertest';
import type { App } from 'supertest/types';
import { ReminderJobs } from '../src/modules/aftersales/reminder-jobs';
import { FakeMailService, USERS, createApp, login, prisma } from './utils';

const VOLT = 'volt-motos.localhost';
const ECO = 'eco-scooters.localhost';
const CPF = '52998224725';

/** Configurador, pós-venda (venda, garantia, revisões, OS) e portal do cliente. */
describe('Configurador e pós-venda (e2e)', () => {
  let app: INestApplication<App>;
  let http: ReturnType<typeof request>;
  const mail = new FakeMailService();
  let volt: string;
  let eco: string;

  const pub = (host: string, path: string) => ({
    get: () => http.get(`/api/public${path}`).set('X-Storefront-Host', host),
    post: (body: object, cookie?: string) => {
      const req = http
        .post(`/api/public${path}`)
        .set('X-Storefront-Host', host)
        .send(body);
      return cookie ? req.set('Cookie', cookie) : req;
    },
  });
  const store = (token: string) => ({
    get: (path: string) =>
      http.get(`/api/store${path}`).set('Authorization', `Bearer ${token}`),
    post: (path: string, body: object = {}) =>
      http
        .post(`/api/store${path}`)
        .set('Authorization', `Bearer ${token}`)
        .send(body),
    patch: (path: string, body: object) =>
      http
        .patch(`/api/store${path}`)
        .set('Authorization', `Bearer ${token}`)
        .send(body),
    put: (path: string, body: object) =>
      http
        .put(`/api/store${path}`)
        .set('Authorization', `Bearer ${token}`)
        .send(body),
  });

  let product: ProductDetailView;
  let leadId: string;

  beforeAll(async () => {
    app = await createApp(mail);
    http = request(app.getHttpServer());
    volt = (await login(app, USERS.voltAdmin)).token;
    eco = (await login(app, USERS.ecoAdmin)).token;
    const catalog = await pub(VOLT, '/products').get().expect(200);
    product = (
      await pub(VOLT, `/products/${catalog.body.items[0].slug}`)
        .get()
        .expect(200)
    ).body;
  });

  afterAll(() => app.close());

  describe('configurador', () => {
    it('o detalhe do veículo traz cores e adicionais do seed', () => {
      expect(product.colors.length).toBeGreaterThan(1);
      expect(product.addons.some((a) => a.kind === 'ACCESSORY')).toBe(true);
      expect(
        product.addons.some((a) => a.serviceType === 'EXTENDED_WARRANTY'),
      ).toBe(true);
    });

    it('recalcula o orçamento com os preços do banco', async () => {
      const input = {
        colorId: product.colors[1].id,
        addonIds: product.addons.map((a) => a.id),
      };
      const res = await pub(VOLT, '/leads')
        .post({
          name: 'Ana Configuradora',
          phone: '42999990000',
          email: 'ana@exemplo.test',
          productSlug: product.slug,
          consent: true,
          configuration: input,
          // Um total adulterado no envio é ignorado.
          total: '1.00',
        })
        .expect(202);
      const expected = buildConfiguration(
        product,
        product.colors,
        product.addons,
        input,
      );
      expect((res.body.configuration as ConfigurationSnapshot).total).toBe(
        expected.total,
      );

      const leads = await store(volt)
        .get('/leads?search=Ana%20Configuradora')
        .expect(200);
      expect(leads.body.items[0]).toMatchObject({
        source: 'CONFIGURATOR',
        configuration: { total: expected.total },
      });
      leadId = leads.body.items[0].id;
    });

    it('recusa item de outro veículo', async () => {
      const other = await pub(ECO, '/products').get().expect(200);
      const ecoProduct = (
        await pub(ECO, `/products/${other.body.items[0].slug}`)
          .get()
          .expect(200)
      ).body as ProductDetailView;
      await pub(VOLT, '/leads')
        .post({
          name: 'Bruno',
          phone: '42999990001',
          productSlug: product.slug,
          consent: true,
          configuration: { addonIds: [ecoProduct.addons[0].id] },
        })
        .expect(400);
    });
  });

  describe('venda e pós-venda', () => {
    let saleId: string;
    let customerId: string;

    it('registrar a venda cria garantias, revisões e converte o lead', async () => {
      const res = await store(volt)
        .post('/aftersales/sales', {
          leadId,
          customer: {
            name: 'Ana Configuradora',
            document: CPF,
            email: 'ana@exemplo.test',
            phone: '42999990000',
            consent: true,
          },
          vin: '9BWZZZ377VT004251',
          soldAt: new Date().toISOString().slice(0, 10),
          total: 15000,
        })
        .expect(201);
      saleId = res.body.id;
      customerId = res.body.customer.id;
      const kinds = res.body.warranties.map((w: { kind: string }) => w.kind);
      expect(kinds).toContain('EXTENDED');
      expect(res.body.maintenance.length).toBeGreaterThan(0);
      const lead = await store(volt).get(`/leads/${leadId}`).expect(200);
      expect(lead.body.status).toBe('CONVERTED');
    });

    it('recusa chassi repetido e CPF inválido', async () => {
      await store(volt)
        .post('/aftersales/sales', {
          customerId,
          productId: (
            await prisma(app).sale.findUniqueOrThrow({ where: { id: saleId } })
          ).productId,
          vin: '9BWZZZ377VT004251',
          soldAt: '2026-11-06',
          total: 1,
        })
        .expect(409);
      await store(volt)
        .post('/aftersales/customers', {
          name: 'X Y',
          document: '11111111111',
          consent: true,
        })
        .expect(400);
    });

    it('outra loja não vê a venda nem o cliente', async () => {
      await store(eco).get(`/aftersales/sales/${saleId}`).expect(404);
      await store(eco).get(`/aftersales/customers/${customerId}`).expect(404);
      const list = await store(eco)
        .get('/aftersales/sales?search=Ana')
        .expect(200);
      expect(list.body.items).toHaveLength(0);
    });

    it('OS: total dos itens, aviso de pronta e trava depois de entregue', async () => {
      const order = await store(volt)
        .post('/aftersales/service-orders', {
          customerId,
          saleId,
          type: 'REPAIR',
          complaint: 'Barulho na roda',
        })
        .expect(201);
      const withItems = await store(volt)
        .put(`/aftersales/service-orders/${order.body.id}/items`, {
          items: [
            {
              kind: 'PART',
              description: 'Rolamento',
              quantity: 2,
              unitPrice: 32.45,
            },
            {
              kind: 'LABOR',
              description: 'Troca',
              quantity: 1.5,
              unitPrice: 80,
            },
          ],
        })
        .expect(200);
      expect(withItems.body.total).toBe('184.90');

      await store(volt)
        .patch(`/aftersales/service-orders/${order.body.id}/status`, {
          status: 'READY',
        })
        .expect(200);
      expect(mail.lastTo('ana@exemplo.test')?.subject).toContain(
        `OS nº ${order.body.number}`,
      );

      await store(volt)
        .patch(`/aftersales/service-orders/${order.body.id}/status`, {
          status: 'DELIVERED',
        })
        .expect(200);
      await store(volt)
        .patch(`/aftersales/service-orders/${order.body.id}`, {
          diagnosis: 'x',
        })
        .expect(409);
    });

    it('o job manda o lembrete de revisão uma vez só', async () => {
      const before = mail.sent.length;
      const first = await app.get(ReminderJobs).run();
      const second = await app.get(ReminderJobs).run();
      // O seed tem revisões vencendo nos próximos 15 dias com e-mail.
      expect(first.emails).toBeGreaterThan(0);
      expect(second.emails).toBe(0);
      expect(mail.sent.length - before).toBe(first.emails);
    });
  });

  describe('portal "Minha moto"', () => {
    const codeFrom = () => {
      const message = mail.lastTo('ana@exemplo.test');
      const match = /(\d{6})/.exec(message?.subject ?? '');
      if (!match) throw new Error('Sem código no e-mail');
      return match[1];
    };
    let cookie: string;

    it('entra com CPF e código, e o cookie só vale na própria loja', async () => {
      await pub(VOLT, '/customer/login').post({ document: CPF }).expect(202);
      // CPF desconhecido recebe a mesma resposta.
      await pub(VOLT, '/customer/login')
        .post({ document: '11144477735' })
        .expect(202);
      const code = codeFrom();

      const ok = await pub(VOLT, '/customer/verify')
        .post({ document: CPF, code })
        .expect(200);
      const raw = ok.headers['set-cookie'] as unknown as string[];
      cookie =
        raw.find((c) => c.startsWith('customer_session='))?.split(';')[0] ?? '';
      expect(raw.join()).toContain('HttpOnly');

      await pub(VOLT, '/customer/verify')
        .post({ document: CPF, code })
        .expect(400);
      const me = await pub(VOLT, '/customer/me')
        .get()
        .set('Cookie', cookie)
        .expect(200);
      expect(me.body.sales[0].warranties.length).toBeGreaterThan(0);

      await pub(ECO, '/customer/me').get().set('Cookie', cookie).expect(401);
    });

    it('pede agendamento de uma revisão do próprio cliente', async () => {
      const me = await pub(VOLT, '/customer/me')
        .get()
        .set('Cookie', cookie)
        .expect(200);
      const pending = me.body.sales[0].maintenance.find(
        (m: { status: string }) => m.status === 'PENDING',
      );
      await pub(VOLT, `/customer/maintenance/${pending.id}/request`)
        .post({}, cookie)
        .expect(204);
      await pub(VOLT, `/customer/maintenance/${pending.id}/request`)
        .post({}, cookie)
        .expect(409);
      const other = await prisma(app).maintenanceSchedule.findFirstOrThrow({
        where: { sale: { customer: { document: { not: CPF } } } },
      });
      await pub(VOLT, `/customer/maintenance/${other.id}/request`)
        .post({}, cookie)
        .expect(404);
    });

    it('sair revoga a sessão', async () => {
      await pub(VOLT, '/customer/logout').post({}, cookie).expect(204);
      await pub(VOLT, '/customer/me').get().set('Cookie', cookie).expect(401);
    });
  });
});

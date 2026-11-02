import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types';
import { StorefrontStatus, TenantStatus } from '../src/generated/prisma/enums';
import { createApp, prisma, tenantIdBySlug } from './utils';

const VOLT = 'volt-motos.localhost';
const ECO = 'eco-scooters.localhost';

describe('Vitrine pública (e2e)', () => {
  let app: INestApplication<App>;
  let http: ReturnType<typeof request>;
  let voltId: string;
  let ecoId: string;

  const get = (host: string, path: string) =>
    http.get(`/api/public${path}`).set('X-Storefront-Host', host);
  const post = (host: string, path: string, body: object) =>
    http.post(`/api/public${path}`).set('X-Storefront-Host', host).send(body);

  beforeAll(async () => {
    app = await createApp();
    http = request(app.getHttpServer());
    voltId = await tenantIdBySlug(app, 'volt-motos');
    ecoId = await tenantIdBySlug(app, 'eco-scooters');
  });

  afterAll(() => app.close());

  describe('resolução da loja pelo hostname', () => {
    it('cada hostname devolve a própria loja, com tema e template', async () => {
      const volt = await get(VOLT, '/storefront').expect(200);
      const eco = await get(ECO, '/storefront').expect(200);
      expect(volt.body).toMatchObject({
        tenantId: voltId,
        store: { name: 'Volt Motos', whatsappNumber: '5511900000001' },
        theme: { primaryColor: '#1F6FEB' },
        seo: { canonicalOrigin: `http://${VOLT}:4000` },
      });
      expect(eco.body.tenantId).toBe(ecoId);
      expect(eco.body.theme.primaryColor).toBe('#16A34A');
      expect(volt.body.template.key).not.toBe(eco.body.template.key);
      expect(volt.headers['cache-control']).toContain('max-age=60');
    });

    it('ignora maiúsculas e porta', async () => {
      const res = await get('VOLT-MOTOS.localhost:4000', '/storefront').expect(
        200,
      );
      expect(res.body.tenantId).toBe(voltId);
    });

    it('usa o Host quando não há cabeçalho da vitrine', async () => {
      const res = await http
        .get('/api/public/storefront')
        .set('Host', `${ECO}:3000`)
        .expect(200);
      expect(res.body.tenantId).toBe(ecoId);
    });

    it.each([
      ['desconhecido', 'nao-existe.localhost'],
      ['inválido', 'bad host!'],
      ['domínio próprio pendente', 'www.voltmotos.test'],
    ])('hostname %s retorna 404', async (_label, host) => {
      await get(host, '/storefront').expect(404);
      await get(host, '/products').expect(404);
    });

    it('loja suspensa ou vitrine despublicada não é servida', async () => {
      const db = prisma(app);
      await db.tenant.update({
        where: { id: ecoId },
        data: { status: TenantStatus.SUSPENDED },
      });
      await get(ECO, '/storefront').expect(404);
      await db.tenant.update({
        where: { id: ecoId },
        data: { status: TenantStatus.ACTIVE },
      });

      await db.storefront.update({
        where: { tenantId: ecoId },
        data: { status: StorefrontStatus.UNPUBLISHED },
      });
      await get(ECO, '/storefront').expect(404);
      await db.storefront.update({
        where: { tenantId: ecoId },
        data: { status: StorefrontStatus.PUBLISHED },
      });
      await get(ECO, '/storefront').expect(200);
    });
  });

  describe('catálogo', () => {
    it('mostra só produtos ativos da própria loja', async () => {
      const res = await get(VOLT, '/products').expect(200);
      const active = await prisma(app).product.count({
        where: { tenantId: voltId, status: 'ACTIVE' },
      });
      expect(res.body.total).toBe(active);
      const ecoSlugs = (
        await prisma(app).product.findMany({
          where: { tenantId: ecoId },
          select: { slug: true },
        })
      ).map((p) => p.slug);
      for (const item of res.body.items) {
        expect(ecoSlugs).not.toContain(item.slug);
        expect(item).not.toHaveProperty('tenantId');
        expect(item).not.toHaveProperty('id');
      }
    });

    it('não mostra rascunhos nem produtos indisponíveis', async () => {
      await get(VOLT, '/products/volt-mini-rascunho').expect(404);
      await get(ECO, '/products/eco-cargo-x').expect(404);
    });

    it('não abre produto de outra loja pelo slug', async () => {
      await get(VOLT, '/products/eco-urban-s1').expect(404);
      const own = await get(ECO, '/products/eco-urban-s1').expect(200);
      expect(own.body).toMatchObject({
        name: 'Eco Urban S1',
        specification: { rangeKm: 70 },
      });
      expect(own.body.images[0].url).toMatch(
        /^https?:\/\/.+\/tenants\/eco-scooters\/products\/eco-urban-s1\//,
      );
    });

    it('filtra por categoria, preço, autonomia e busca', async () => {
      const scooters = await get(ECO, '/products?category=BICYCLE').expect(200);
      expect(scooters.body.items.map((p: { slug: string }) => p.slug)).toEqual([
        'eco-bike-e2',
      ]);

      const cheap = await get(ECO, '/products?maxPrice=6000').expect(200);
      expect(cheap.body.items.map((p: { slug: string }) => p.slug)).toEqual([
        'eco-bike-e2',
      ]);

      const longRange = await get(VOLT, '/products?minRangeKm=120').expect(200);
      expect(longRange.body.items.map((p: { slug: string }) => p.slug)).toEqual(
        ['volt-sport-5000'],
      );

      const search = await get(VOLT, '/products?search=city').expect(200);
      expect(search.body.total).toBe(1);

      await get(VOLT, '/products?category=CARRO').expect(400);
    });

    it('ordena por preço com "sob consulta" por último', async () => {
      const res = await get(VOLT, '/products?sort=price_asc').expect(200);
      const prices = res.body.items.map(
        (p: { price: string | null }) => p.price,
      );
      expect(prices[prices.length - 1]).toBeNull();
    });

    it('sitemap lista páginas e produtos visíveis', async () => {
      const res = await get(ECO, '/sitemap').expect(200);
      const paths = res.body.map((e: { path: string }) => e.path);
      expect(paths).toEqual(
        expect.arrayContaining([
          '/',
          '/veiculos',
          '/contato',
          '/veiculos/eco-urban-s1',
        ]),
      );
      expect(paths).not.toContain('/veiculos/eco-cargo-x');
    });
  });

  describe('leads e WhatsApp', () => {
    it('registra o lead na loja do hostname, ligado ao produto', async () => {
      await post(VOLT, '/leads', {
        name: 'Visitante Teste',
        phone: '(11) 97777-6666',
        message: 'Quero um test ride',
        productSlug: 'volt-city-3000',
        consent: true,
      }).expect(202);

      const lead = await prisma(app).lead.findFirstOrThrow({
        where: { name: 'Visitante Teste' },
        include: { product: true },
      });
      expect(lead).toMatchObject({
        tenantId: voltId,
        phone: '11977776666',
        source: 'PRODUCT_PAGE',
        status: 'NEW',
      });
      expect(lead.product?.slug).toBe('volt-city-3000');
    });

    it('produto de outra loja não é vinculado ao lead', async () => {
      await post(VOLT, '/leads', {
        name: 'Visitante Cruzado',
        email: 'cruzado@x.test',
        productSlug: 'eco-urban-s1',
        consent: true,
      }).expect(202);
      const lead = await prisma(app).lead.findFirstOrThrow({
        where: { name: 'Visitante Cruzado' },
      });
      expect(lead).toMatchObject({
        tenantId: voltId,
        productId: null,
        source: 'CONTACT_FORM',
      });
    });

    it('exige consentimento e algum contato', async () => {
      await post(VOLT, '/leads', {
        name: 'Sem consentimento',
        phone: '11977776666',
      }).expect(400);
      await post(VOLT, '/leads', {
        name: 'Sem contato',
        consent: true,
      }).expect(400);
    });

    it('descarta envio de robô (campo-armadilha) sem revelar', async () => {
      await post(VOLT, '/leads', {
        name: 'Robo',
        email: 'robo@spam.test',
        consent: true,
        website: 'http://spam.test',
      }).expect(202);
      expect(await prisma(app).lead.count({ where: { name: 'Robo' } })).toBe(0);
    });

    it('clique no WhatsApp vira evento, não lead', async () => {
      const leadsBefore = await prisma(app).lead.count({
        where: { tenantId: ecoId },
      });
      await post(ECO, '/events/whatsapp-click', {
        productSlug: 'eco-urban-s1',
      }).expect(204);
      await post(ECO, '/events/whatsapp-click', {}).expect(204);

      const events = await prisma(app).storefrontEvent.findMany({
        where: { tenantId: ecoId, type: 'WHATSAPP_CLICK' },
      });
      expect(events).toHaveLength(2);
      expect(await prisma(app).lead.count({ where: { tenantId: ecoId } })).toBe(
        leadsBefore,
      );
    });

    it('loja não publicada não recebe leads', async () => {
      await post('www.voltmotos.test', '/leads', {
        name: 'Nada',
        email: 'nada@x.test',
        consent: true,
      }).expect(404);
    });
  });
});

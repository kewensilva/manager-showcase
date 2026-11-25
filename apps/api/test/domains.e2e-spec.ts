import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types';
import { DomainsService } from '../src/modules/domains/domains.service';
import {
  FakeDnsResolver,
  FakeMailService,
  USERS,
  createApp,
  login,
  prisma,
} from './utils';

/**
 * Domínio próprio e publicação (passos 5, 7 e 8 da seção 13), numa loja
 * criada só para este arquivo.
 */
describe('Domínios e publicação (e2e)', () => {
  let app: INestApplication<App>;
  let http: ReturnType<typeof request>;
  const dns = new FakeDnsResolver();
  let token: string;
  let tenantId: string;

  const asAdmin = (req: request.Test) =>
    req.set('Authorization', `Bearer ${token}`);
  const domains = () => `/api/admin/tenants/${tenantId}/domains`;
  const publicStorefront = (host: string) =>
    http.get('/api/public/storefront').set('X-Storefront-Host', host);

  beforeAll(async () => {
    app = await createApp(new FakeMailService(), dns);
    http = request(app.getHttpServer());
    token = (await login(app, USERS.superAdmin)).token;
    const created = await asAdmin(
      http.post('/api/admin/tenants').send({ name: 'Moto Domínio Teste' }),
    ).expect(201);
    tenantId = created.body.id;
  });

  afterAll(() => app.close());

  describe('publicação', () => {
    it('lista o que falta e não publica loja incompleta', async () => {
      const res = await asAdmin(
        http.get(`/api/admin/tenants/${tenantId}/publication`),
      ).expect(200);
      expect(res.body.ready).toBe(false);
      const missing = res.body.items
        .filter((i: { ok: boolean; required: boolean }) => i.required && !i.ok)
        .map((i: { key: string }) => i.key)
        .sort();
      expect(missing).toEqual(['contact', 'template', 'tenant']);

      const refused = await asAdmin(
        http.post(`/api/admin/tenants/${tenantId}/storefront/publish`),
      ).expect(400);
      expect(refused.body.message).toContain('Template escolhido');
    });

    it('publica quando os requisitos são atendidos e a vitrine passa a responder', async () => {
      const templates = await asAdmin(http.get('/api/admin/templates'));
      await asAdmin(
        http.put(`/api/admin/tenants/${tenantId}/storefront`).send({
          templateVersionId: templates.body[0].versions[0].id,
        }),
      ).expect(200);
      await asAdmin(
        http
          .put(`/api/admin/tenants/${tenantId}/settings`)
          .send({ whatsappNumber: '5531911112222' }),
      ).expect(200);
      await asAdmin(
        http
          .patch(`/api/admin/tenants/${tenantId}/status`)
          .send({ status: 'ACTIVE' }),
      ).expect(200);

      const subdomain = 'moto-dominio-teste.localhost';
      await publicStorefront(subdomain).expect(404);

      const published = await asAdmin(
        http.post(`/api/admin/tenants/${tenantId}/storefront/publish`),
      ).expect(200);
      expect(published.body).toMatchObject({
        status: 'PUBLISHED',
        ready: true,
      });
      const recommended = published.body.items.filter(
        (i: { required: boolean; ok: boolean }) => !i.required && !i.ok,
      );
      expect(recommended.map((i: { key: string }) => i.key).sort()).toEqual([
        'logo',
        'products',
      ]);

      await publicStorefront(subdomain).expect(200);
    });
  });

  describe('domínio próprio', () => {
    let domainId: string;
    const host = 'www.motodominio.test';

    it('cadastra normalizando e devolve as instruções de DNS', async () => {
      const res = await asAdmin(
        http
          .post(domains())
          .send({ hostname: 'https://WWW.MotoDominio.test/loja' }),
      ).expect(201);
      domainId = res.body.id;
      expect(res.body).toMatchObject({
        hostname: host,
        type: 'CUSTOM',
        status: 'PENDING',
        isPrimary: false,
        dns: {
          txt: {
            name: `_showcase-verify.${host}`,
            value: expect.stringMatching(/^showcase-verify=[0-9a-f]{32}$/),
          },
          target: { type: 'CNAME', name: host, value: 'vitrines.localhost' },
        },
      });
    });

    it('recusa domínio inválido, da plataforma ou de outra loja', async () => {
      await asAdmin(
        http.post(domains()).send({ hostname: 'sem-ponto' }),
      ).expect(400);
      await asAdmin(
        http.post(domains()).send({ hostname: 'qualquer.localhost' }),
      ).expect(400);
      await asAdmin(
        http.post(domains()).send({ hostname: 'www.voltmotos.test' }),
      ).expect(409);
      await asAdmin(http.post(domains()).send({ hostname: host })).expect(409);
    });

    it('pendente não serve a vitrine nem pode ser principal', async () => {
      await publicStorefront(host).expect(404);
      await asAdmin(http.post(`${domains()}/${domainId}/primary`)).expect(400);
      await http
        .get('/api/internal/domains/allowed')
        .query({ domain: host })
        .expect(404);
    });

    it('TXT ausente ou errado deixa o domínio em FAILED com o motivo', async () => {
      const missing = await asAdmin(
        http.post(`${domains()}/${domainId}/verify`),
      ).expect(200);
      expect(missing.body).toMatchObject({
        status: 'FAILED',
        failureReason: 'Registro TXT de verificação não encontrado',
      });

      dns.records.set(`_showcase-verify.${host}`, ['showcase-verify=outro']);
      const wrong = await asAdmin(
        http.post(`${domains()}/${domainId}/verify`),
      ).expect(200);
      expect(wrong.body.failureReason).toContain('valor diferente');

      dns.failing = true;
      const down = await asAdmin(
        http.post(`${domains()}/${domainId}/verify`),
      ).expect(200);
      expect(down.body.failureReason).toContain(
        'Não foi possível consultar o DNS',
      );
      dns.failing = false;
    });

    it('a reverificação automática ativa quando o DNS propaga', async () => {
      const list = await asAdmin(http.get(domains())).expect(200);
      const expected = list.body.find((d: { id: string }) => d.id === domainId)
        .dns.txt.value;
      dns.records.set(`_showcase-verify.${host}`, ['v=spf1 -all', expected]);

      const result = await app.get(DomainsService).recheckPending();
      expect(result.activated).toBeGreaterThanOrEqual(1);

      const domain = await prisma(app).tenantDomain.findUniqueOrThrow({
        where: { id: domainId },
      });
      expect(domain).toMatchObject({ status: 'ACTIVE', failureReason: null });
      expect(domain.verifiedAt).not.toBeNull();

      const log = await prisma(app).auditLog.findFirst({
        where: { action: 'domain.verify.success', entityId: domainId },
      });
      expect(log).toMatchObject({ actorUserId: null, tenantId });
    });

    it('domínio ativo serve a vitrine e libera emissão de SSL', async () => {
      const res = await publicStorefront(host).expect(200);
      expect(res.body.tenantId).toBe(tenantId);
      await http
        .get('/api/internal/domains/allowed')
        .query({ domain: host })
        .expect(200);
      await http
        .get('/api/internal/domains/allowed')
        .query({ domain: 'nao-cadastrado.test' })
        .expect(404);
    });

    it('vira principal e passa a ser a URL canônica; principal não pode ser removido', async () => {
      const list = await asAdmin(
        http.post(`${domains()}/${domainId}/primary`),
      ).expect(200);
      const primaries = list.body.filter(
        (d: { isPrimary: boolean }) => d.isPrimary,
      );
      expect(primaries.map((d: { hostname: string }) => d.hostname)).toEqual([
        host,
      ]);

      const storefront = await publicStorefront(host).expect(200);
      expect(storefront.body.seo.canonicalOrigin).toBe(`http://${host}:4000`);

      await asAdmin(http.delete(`${domains()}/${domainId}`)).expect(400);
    });

    it('subdomínio da plataforma não pode ser verificado nem removido', async () => {
      const list = await asAdmin(http.get(domains())).expect(200);
      const sub = list.body.find(
        (d: { type: string }) => d.type === 'SUBDOMAIN',
      );
      expect(sub.dns).toBeNull();
      await asAdmin(http.post(`${domains()}/${sub.id}/verify`)).expect(400);
      await asAdmin(http.delete(`${domains()}/${sub.id}`)).expect(400);

      // Volta o subdomínio para principal e remove o domínio próprio.
      await asAdmin(http.post(`${domains()}/${sub.id}/primary`)).expect(200);
      await asAdmin(http.delete(`${domains()}/${domainId}`)).expect(204);
      await publicStorefront(host).expect(404);
    });

    it('outra loja não acessa os domínios desta (só Super Admin)', async () => {
      const volt = await login(app, USERS.voltAdmin);
      await http
        .get(domains())
        .set('Authorization', `Bearer ${volt.token}`)
        .expect(403);
    });
  });

  describe('despublicação', () => {
    it('despublica, a vitrine sai do ar e não pode despublicar de novo', async () => {
      await asAdmin(
        http.post(`/api/admin/tenants/${tenantId}/storefront/unpublish`),
      ).expect(200);
      await publicStorefront('moto-dominio-teste.localhost').expect(404);
      await http
        .get('/api/internal/domains/allowed')
        .query({ domain: 'moto-dominio-teste.localhost' })
        .expect(404);
      await asAdmin(
        http.post(`/api/admin/tenants/${tenantId}/storefront/unpublish`),
      ).expect(400);

      const actions = (
        await prisma(app).auditLog.findMany({
          where: { tenantId, action: { startsWith: 'storefront.' } },
          select: { action: true },
        })
      ).map((a) => a.action);
      expect(actions).toEqual(
        expect.arrayContaining(['storefront.publish', 'storefront.unpublish']),
      );
    });
  });
});

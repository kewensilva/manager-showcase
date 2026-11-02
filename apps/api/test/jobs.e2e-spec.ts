import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types';
import { SslProvisioner } from '../src/modules/domains/ssl-provisioner';
import {
  FakeDnsResolver,
  FakeMailService,
  USERS,
  createApp,
  login,
  prisma,
  tenantIdBySlug,
} from './utils';

const CRON = `Bearer ${process.env['CRON_SECRET']}`;

describe('Jobs, LGPD e produção (e2e)', () => {
  let app: INestApplication<App>;
  let http: ReturnType<typeof request>;
  const dns = new FakeDnsResolver();
  let ecoId: string;

  beforeAll(async () => {
    app = await createApp(new FakeMailService(), dns);
    http = request(app.getHttpServer());
    ecoId = await tenantIdBySlug(app, 'eco-scooters');
  });

  afterAll(() => app.close());

  describe('rota de jobs (Vercel Cron)', () => {
    it('exige o segredo', async () => {
      await http.get('/api/internal/jobs/run').expect(401);
      await http
        .get('/api/internal/jobs/run')
        .set('Authorization', 'Bearer errado')
        .expect(401);
    });

    it('aplica a retenção: apaga só o que passou do prazo', async () => {
      const db = prisma(app);
      const old = new Date();
      old.setMonth(old.getMonth() - 25);
      const expiredLead = await db.lead.create({
        data: {
          tenantId: ecoId,
          name: 'Lead Antigo',
          phone: '21900000000',
          source: 'CONTACT_FORM',
          consentAt: old,
          createdAt: old,
        },
      });
      const recentLead = await db.lead.create({
        data: {
          tenantId: ecoId,
          name: 'Lead Recente',
          phone: '21900000001',
          source: 'CONTACT_FORM',
          consentAt: new Date(),
        },
      });
      const oldEvent = await db.storefrontEvent.create({
        data: { tenantId: ecoId, type: 'WHATSAPP_CLICK', createdAt: old },
      });

      const res = await http
        .get('/api/internal/jobs/run')
        .set('Authorization', CRON)
        .expect(200);
      expect(res.body.retention.leads).toBeGreaterThanOrEqual(1);
      expect(res.body.retention.events).toBeGreaterThanOrEqual(1);
      expect(res.body.domains).toEqual(
        expect.objectContaining({ checked: expect.any(Number) }),
      );

      expect(
        await db.lead.findUnique({ where: { id: expiredLead.id } }),
      ).toBeNull();
      expect(
        await db.lead.findUnique({ where: { id: recentLead.id } }),
      ).not.toBeNull();
      expect(
        await db.storefrontEvent.findUnique({ where: { id: oldEvent.id } }),
      ).toBeNull();
    });
  });

  describe('exclusão de lead a pedido do titular', () => {
    it('só administrador da loja exclui, e a auditoria não guarda dados pessoais', async () => {
      const db = prisma(app);
      const lead = await db.lead.create({
        data: {
          tenantId: ecoId,
          name: 'Titular Pedido',
          email: 'titular@x.test',
          source: 'CONTACT_FORM',
          consentAt: new Date(),
        },
      });
      const operator = await login(app, 'loja@ecoscooters.test');
      await http
        .delete(`/api/store/leads/${lead.id}`)
        .set('Authorization', `Bearer ${operator.token}`)
        .expect(403);

      const volt = await login(app, USERS.voltAdmin);
      await http
        .delete(`/api/store/leads/${lead.id}`)
        .set('Authorization', `Bearer ${volt.token}`)
        .expect(404);

      const admin = await login(app, USERS.ecoAdmin);
      await http
        .delete(`/api/store/leads/${lead.id}`)
        .set('Authorization', `Bearer ${admin.token}`)
        .expect(204);
      expect(await db.lead.findUnique({ where: { id: lead.id } })).toBeNull();

      const log = await db.auditLog.findFirstOrThrow({
        where: { action: 'lead.delete', entityId: lead.id },
      });
      expect(JSON.stringify(log.metadata)).not.toContain('titular@x.test');
    });
  });

  describe('IP do visitante repassado pelo SSR', () => {
    it('com o segredo interno, a auditoria registra o IP enviado', async () => {
      const admin = await login(app, USERS.ecoAdmin);
      const lead = await prisma(app).lead.create({
        data: {
          tenantId: ecoId,
          name: 'IP Teste',
          phone: '21900000002',
          source: 'CONTACT_FORM',
          consentAt: new Date(),
        },
      });
      await http
        .patch(`/api/store/leads/${lead.id}/status`)
        .set('Authorization', `Bearer ${admin.token}`)
        .set('x-internal-secret', process.env['INTERNAL_API_SECRET'] as string)
        .set('x-client-ip', '203.0.113.7')
        .send({ status: 'CONTACTED' })
        .expect(200);
      await http
        .patch(`/api/store/leads/${lead.id}/status`)
        .set('Authorization', `Bearer ${admin.token}`)
        .set('x-internal-secret', 'forjado')
        .set('x-client-ip', '198.51.100.9')
        .send({ status: 'NEGOTIATING' })
        .expect(200);

      const ips = (
        await prisma(app).auditLog.findMany({
          where: { action: 'lead.status.update', entityId: lead.id },
          orderBy: { createdAt: 'asc' },
          select: { ip: true },
        })
      ).map((l) => l.ip);
      expect(ips[0]).toBe('203.0.113.7');
      expect(ips[1]).not.toBe('198.51.100.9');
    });
  });

  describe('headers de segurança', () => {
    it('a API responde com CSP restritiva e sem frames', async () => {
      const res = await http.get('/api/health').expect(200);
      expect(res.headers['content-security-policy']).toContain(
        "default-src 'none'",
      );
      expect(res.headers['content-security-policy']).toContain(
        "frame-ancestors 'none'",
      );
      expect(res.headers['x-content-type-options']).toBe('nosniff');
    });
  });
});

describe('Hospedagem recusa o domínio (e2e)', () => {
  let app: INestApplication<App>;
  const dns = new FakeDnsResolver();
  const ssl = {
    provision: jest
      .fn()
      .mockRejectedValue(new Error('Vercel 409: Domain is already in use')),
    release: jest.fn().mockResolvedValue(undefined),
  };

  beforeAll(async () => {
    const { Test } = await import('@nestjs/testing');
    const { AppModule } = await import('../src/app/app.module');
    const { configureApp } = await import('../src/app/configure-app');
    const { MailService } = await import('../src/modules/mail/mail.service');
    const { DnsResolver } = await import('../src/modules/domains/dns-resolver');
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(MailService)
      .useValue(new FakeMailService())
      .overrideProvider(DnsResolver)
      .useValue(dns)
      .overrideProvider(SslProvisioner)
      .useValue(ssl)
      .compile();
    app = moduleRef.createNestApplication({ logger: false });
    configureApp(app);
    await app.init();
  });

  afterAll(() => app.close());

  it('TXT correto mas hospedagem recusou: FAILED com o motivo, e tenta de novo depois', async () => {
    const http = request(app.getHttpServer());
    const { token } = await login(app, USERS.superAdmin);
    const voltId = await tenantIdBySlug(app, 'volt-motos');
    const auth = { Authorization: `Bearer ${token}` };
    const domains = `/api/admin/tenants/${voltId}/domains`;

    const added = await http
      .post(domains)
      .set(auth)
      .send({ hostname: 'recusado.voltmotos.test' })
      .expect(201);
    dns.records.set(`_showcase-verify.recusado.voltmotos.test`, [
      added.body.dns.txt.value,
    ]);

    const failed = await http
      .post(`${domains}/${added.body.id}/verify`)
      .set(auth)
      .expect(200);
    expect(failed.body.status).toBe('FAILED');
    expect(failed.body.failureReason).toContain('Domain is already in use');

    ssl.provision.mockResolvedValueOnce(undefined);
    const ok = await http
      .post(`${domains}/${added.body.id}/verify`)
      .set(auth)
      .expect(200);
    expect(ok.body).toMatchObject({ status: 'ACTIVE', failureReason: null });
    expect(ssl.provision).toHaveBeenCalledTimes(2);

    await http.delete(`${domains}/${added.body.id}`).set(auth).expect(204);
    expect(ssl.release).toHaveBeenCalledWith('recusado.voltmotos.test');
  });
});

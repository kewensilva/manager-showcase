import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types';
import { MembershipRole } from '../src/generated/prisma/enums';
import { InvitesService } from '../src/modules/invites/invites.service';
import {
  PASSWORD,
  USERS,
  createApp,
  login,
  prisma,
  tenantIdBySlug,
} from './utils';

describe('Convites (e2e)', () => {
  let app: INestApplication<App>;
  let http: ReturnType<typeof request>;
  let invites: InvitesService;
  let voltId: string;

  beforeAll(async () => {
    app = await createApp();
    http = request(app.getHttpServer());
    invites = app.get(InvitesService);
    voltId = await tenantIdBySlug(app, 'volt-motos');
  });

  afterAll(() => app.close());

  it('novo usuário aceita convite de loja e acessa só essa loja', async () => {
    const email = 'novo.vendedor@voltmotos.test';
    const { token } = await invites.create({
      email,
      tenantId: voltId,
      role: MembershipRole.STORE_OPERATOR,
      createdById: null,
    });

    const preview = await http
      .post('/api/auth/invites/preview')
      .send({ token })
      .expect(200);
    expect(preview.body).toMatchObject({
      email,
      tenantName: 'Volt Motos',
      role: 'STORE_OPERATOR',
      existingAccount: false,
    });

    await http
      .post('/api/auth/invites/accept')
      .send({ token, name: 'Novo Vendedor', password: 'senha-forte-123' })
      .expect(200);

    const { session } = await login(app, email, 'senha-forte-123');
    expect(session.memberships).toEqual([
      expect.objectContaining({ tenantId: voltId, role: 'STORE_OPERATOR' }),
    ]);

    // Convite não pode ser reutilizado.
    await http
      .post('/api/auth/invites/accept')
      .send({ token, name: 'Outro', password: 'outra-senha-123' })
      .expect(404);

    const log = await prisma(app).auditLog.findFirst({
      where: { action: 'invite.accept', tenantId: voltId },
    });
    expect(log).not.toBeNull();
  });

  it('conta existente precisa da senha atual, que não é alterada', async () => {
    const ecoId = await tenantIdBySlug(app, 'eco-scooters');
    const { token } = await invites.create({
      email: USERS.voltAdmin,
      tenantId: ecoId,
      role: MembershipRole.STORE_ADMIN,
      createdById: null,
    });

    await http
      .post('/api/auth/invites/accept')
      .send({ token, name: 'Qualquer', password: 'senha-errada-123' })
      .expect(401);

    await http
      .post('/api/auth/invites/accept')
      .send({ token, name: 'Qualquer', password: PASSWORD })
      .expect(200);

    const { session } = await login(app, USERS.voltAdmin);
    expect(session.memberships.map((m) => m.tenantSlug).sort()).toEqual([
      'eco-scooters',
      'volt-motos',
    ]);

    await prisma(app).membership.deleteMany({
      where: { tenantId: ecoId, user: { email: USERS.voltAdmin } },
    });
  });

  it('convite expirado, revogado ou inexistente é rejeitado', async () => {
    const { id, token } = await invites.create({
      email: 'expirado@voltmotos.test',
      tenantId: voltId,
      role: MembershipRole.STORE_OPERATOR,
      createdById: null,
    });
    await prisma(app).inviteToken.update({
      where: { id },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    await http.post('/api/auth/invites/preview').send({ token }).expect(404);

    const replaced = await invites.create({
      email: 'trocado@voltmotos.test',
      tenantId: voltId,
      role: MembershipRole.STORE_OPERATOR,
      createdById: null,
    });
    // Um novo convite para o mesmo e-mail revoga o anterior.
    await invites.create({
      email: 'trocado@voltmotos.test',
      tenantId: voltId,
      role: MembershipRole.STORE_OPERATOR,
      createdById: null,
    });
    await http
      .post('/api/auth/invites/preview')
      .send({ token: replaced.token })
      .expect(404);

    await http
      .post('/api/auth/invites/preview')
      .send({ token: 'x'.repeat(43) })
      .expect(404);
  });

  it('não convida quem já é membro da loja', async () => {
    await expect(
      invites.create({
        email: USERS.voltOperator,
        tenantId: voltId,
        role: MembershipRole.STORE_OPERATOR,
        createdById: null,
      }),
    ).rejects.toThrow('Usuário já é membro da loja');
  });

  it('exige senha com tamanho mínimo', async () => {
    const { token } = await invites.create({
      email: 'senha.curta@voltmotos.test',
      tenantId: voltId,
      role: MembershipRole.STORE_OPERATOR,
      createdById: null,
    });
    await http
      .post('/api/auth/invites/accept')
      .send({ token, name: 'Fulano', password: 'curta' })
      .expect(400);
  });
});

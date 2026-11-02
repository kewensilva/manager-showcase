import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../../config/env.schema';
import { PrismaService } from '../../database/prisma.service';
import {
  MembershipRole,
  PlatformRole,
  TenantStatus,
  UserStatus,
} from '../../generated/prisma/enums';
import { AuditService } from '../audit/audit.service';
import { inviteEmail } from '../mail/invite-email';
import { MailService } from '../mail/mail.service';
import {
  generateToken,
  hashPassword,
  sha256,
  verifyPassword,
} from '../auth/secrets';

export interface CreateInviteInput {
  email: string;
  /** Nulo = convite de plataforma (novo Super Admin). */
  tenantId: string | null;
  /** Obrigatório para convite de loja; ignorado para plataforma. */
  role?: MembershipRole;
  createdById: string | null;
}

export interface InvitePreview {
  email: string;
  tenantName: string | null;
  role: MembershipRole | null;
  platformAdmin: boolean;
  /** true quando o e-mail já tem conta ativa: aceitar exige a senha atual. */
  existingAccount: boolean;
}

const INVALID_INVITE = 'Convite inválido ou expirado';

/**
 * Convites por e-mail. O token em claro só existe no retorno de `create`
 * (para envio no link); o banco guarda apenas o hash.
 *
 * Quem pode convidar quem é decidido por quem chama (Master Admin, Store
 * Admin), não aqui.
 */
@Injectable()
export class InvitesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService<Env, true>,
    private readonly audit: AuditService,
    private readonly mail: MailService,
  ) {}

  /**
   * Cria o convite e envia o link por e-mail. Convites de loja abrem o painel
   * do lojista; convites de plataforma, o Master Admin. O token vai no
   * fragmento (#) da URL, que o navegador não envia a servidores.
   */
  async send(input: CreateInviteInput): Promise<{ id: string }> {
    const { id, token } = await this.create(input);
    const tenant = input.tenantId
      ? await this.prisma.tenant.findUnique({
          where: { id: input.tenantId },
          select: { name: true },
        })
      : null;
    const baseUrl = input.tenantId
      ? this.config.get('STORE_ADMIN_URL', { infer: true })
      : this.config.get('MASTER_ADMIN_URL', { infer: true });

    await this.mail.send(
      inviteEmail({
        to: input.email.trim().toLowerCase(),
        link: `${baseUrl}/convite#token=${token}`,
        tenantName: tenant?.name ?? null,
        role: input.role ?? null,
        expiresInHours: this.config.get('INVITE_TTL_HOURS', { infer: true }),
      }),
    );
    return { id };
  }

  async create(
    input: CreateInviteInput,
  ): Promise<{ id: string; token: string }> {
    const email = input.email.trim().toLowerCase();
    if (input.tenantId && !input.role) {
      throw new BadRequestException('Convite de loja exige papel');
    }

    if (input.tenantId) {
      const existing = await this.prisma.membership.findFirst({
        where: { tenantId: input.tenantId, user: { email } },
        select: { id: true },
      });
      if (existing) throw new ConflictException('Usuário já é membro da loja');
    }

    const token = generateToken();
    const ttlHours = this.config.get('INVITE_TTL_HOURS', { infer: true });
    const invite = await this.prisma.$transaction(async (tx) => {
      // Um convite pendente por e-mail e escopo: o novo substitui o anterior.
      await tx.inviteToken.updateMany({
        where: {
          email,
          tenantId: input.tenantId,
          acceptedAt: null,
          revokedAt: null,
        },
        data: { revokedAt: new Date() },
      });
      return tx.inviteToken.create({
        data: {
          email,
          tenantId: input.tenantId,
          role: input.tenantId ? input.role : null,
          tokenHash: sha256(token),
          expiresAt: new Date(Date.now() + ttlHours * 60 * 60 * 1000),
          createdById: input.createdById,
        },
      });
    });

    await this.audit.record({
      action: 'invite.create',
      entityType: 'InviteToken',
      entityId: invite.id,
      tenantId: input.tenantId,
      actorUserId: input.createdById,
      metadata: { email, role: invite.role },
    });
    return { id: invite.id, token };
  }

  async preview(token: string): Promise<InvitePreview> {
    const invite = await this.findValid(token);
    const user = await this.prisma.user.findUnique({
      where: { email: invite.email },
      select: { status: true },
    });
    return {
      email: invite.email,
      tenantName: invite.tenant?.name ?? null,
      role: invite.role,
      platformAdmin: invite.tenantId === null,
      existingAccount: user?.status === UserStatus.ACTIVE,
    };
  }

  /**
   * Aceita o convite. Conta nova (ou ainda não ativada) define nome e senha;
   * conta ativa precisa confirmar a senha atual, que não é alterada.
   */
  async accept(
    token: string,
    input: { name: string; password: string },
  ): Promise<{ email: string }> {
    const invite = await this.findValid(token);
    const user = await this.prisma.user.findUnique({
      where: { email: invite.email },
      select: { id: true, status: true, passwordHash: true },
    });

    if (user?.status === UserStatus.BLOCKED) {
      throw new ForbiddenException('Usuário bloqueado');
    }
    if (
      user?.status === UserStatus.ACTIVE &&
      !(await verifyPassword(user.passwordHash, input.password))
    ) {
      throw new UnauthorizedException('Senha atual incorreta');
    }
    const newPasswordHash =
      user?.status === UserStatus.ACTIVE
        ? undefined
        : await hashPassword(input.password);

    const userId = await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.inviteToken.updateMany({
        where: { id: invite.id, acceptedAt: null, revokedAt: null },
        data: { acceptedAt: new Date() },
      });
      if (count !== 1) throw new NotFoundException(INVALID_INVITE);

      const account = user
        ? await tx.user.update({
            where: { id: user.id },
            data: newPasswordHash
              ? {
                  name: input.name,
                  passwordHash: newPasswordHash,
                  status: UserStatus.ACTIVE,
                }
              : {},
          })
        : await tx.user.create({
            data: {
              email: invite.email,
              name: input.name,
              passwordHash: newPasswordHash,
              status: UserStatus.ACTIVE,
            },
          });

      if (invite.tenantId && invite.role) {
        await tx.membership.upsert({
          where: {
            userId_tenantId: { userId: account.id, tenantId: invite.tenantId },
          },
          update: {},
          create: {
            userId: account.id,
            tenantId: invite.tenantId,
            role: invite.role,
          },
        });
      } else {
        await tx.user.update({
          where: { id: account.id },
          data: { platformRole: PlatformRole.SUPER_ADMIN },
        });
      }
      return account.id;
    });

    await this.audit.record({
      action: 'invite.accept',
      entityType: 'InviteToken',
      entityId: invite.id,
      tenantId: invite.tenantId,
      actorUserId: userId,
    });
    return { email: invite.email };
  }

  private async findValid(token: string) {
    const invite = await this.prisma.inviteToken.findUnique({
      where: { tokenHash: sha256(token) },
      include: { tenant: { select: { name: true, status: true } } },
    });
    if (
      !invite ||
      invite.acceptedAt ||
      invite.revokedAt ||
      invite.expiresAt <= new Date() ||
      invite.tenant?.status === TenantStatus.CANCELED
    ) {
      throw new NotFoundException(INVALID_INVITE);
    }
    return invite;
  }
}

import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ClsService } from 'nestjs-cls';
import type { RequestContext } from '../../common/context/request-context';
import type { Env } from '../../config/env.schema';
import { TenantPrismaService } from '../../database/tenant-prisma.service';
import { Prisma } from '../../generated/prisma/client';
import {
  LeadStatus,
  MembershipRole,
  ProductStatus,
  StorefrontEventType,
} from '../../generated/prisma/enums';
import type { UpdateStoreSettingsDto } from '../admin/dto/storefront.dto';
import { InvitesService } from '../invites/invites.service';
import { PlanLimitsService } from './plan-limits.service';

const DAYS_30 = 30 * 24 * 60 * 60 * 1000;

/** Visão geral, dados comerciais e equipe da loja ativa. */
@Injectable()
export class StoreAccountService {
  constructor(
    private readonly db: TenantPrismaService,
    private readonly limits: PlanLimitsService,
    private readonly invites: InvitesService,
    private readonly config: ConfigService<Env, true>,
    private readonly cls: ClsService<RequestContext>,
  ) {}

  /** Dashboard do lojista: vitrine, plano, uso e indicadores. */
  async overview() {
    const since = new Date(Date.now() - DAYS_30);
    const [
      tenant,
      byStatus,
      newLeads,
      leads30d,
      clicks30d,
      recentLeads,
      usage,
    ] = await Promise.all([
      this.db.client.tenant.findFirstOrThrow({
        select: {
          name: true,
          slug: true,
          status: true,
          storefront: {
            select: {
              status: true,
              templateVersion: {
                select: { version: true, template: { select: { name: true } } },
              },
            },
          },
          domains: { where: { isPrimary: true }, select: { hostname: true } },
        },
      }),
      this.db.client.product.groupBy({
        by: ['status'],
        _count: { _all: true },
      }),
      this.db.client.lead.count({ where: { status: LeadStatus.NEW } }),
      this.db.client.lead.count({ where: { createdAt: { gte: since } } }),
      this.db.client.storefrontEvent.count({
        where: {
          type: StorefrontEventType.WHATSAPP_CLICK,
          createdAt: { gte: since },
        },
      }),
      this.db.client.lead.findMany({
        take: 5,
        orderBy: { createdAt: 'desc' },
        include: { product: { select: { name: true } } },
      }),
      this.limits.usage(),
    ]);

    const hostname = tenant.domains[0]?.hostname;
    return {
      store: { name: tenant.name, slug: tenant.slug, status: tenant.status },
      storefront: {
        status: tenant.storefront?.status ?? null,
        template: tenant.storefront?.templateVersion
          ? `${tenant.storefront.templateVersion.template.name} v${tenant.storefront.templateVersion.version}`
          : null,
        url: hostname ? this.storefrontUrl(hostname) : null,
      },
      plan: usage,
      products: Object.fromEntries(
        Object.values(ProductStatus).map((status) => [
          status,
          byStatus.find((row) => row.status === status)?._count._all ?? 0,
        ]),
      ),
      leads: { new: newLeads, last30Days: leads30d },
      whatsappClicksLast30Days: clicks30d,
      recentLeads,
    };
  }

  // `tenantId` do create é preenchido pelo cliente com escopo.
  async settings() {
    return this.db.client.storeSettings.upsert({
      where: { tenantId: this.tenantId() },
      update: {},
      create: {} as Prisma.StoreSettingsUncheckedCreateInput,
    });
  }

  updateSettings(dto: UpdateStoreSettingsDto) {
    return this.db.client.storeSettings.upsert({
      where: { tenantId: this.tenantId() },
      update: dto,
      create: dto as Prisma.StoreSettingsUncheckedCreateInput,
    });
  }

  // ─── Equipe ─────────────────────────────────────────────────────────────

  async team() {
    const [members, invites] = await Promise.all([
      this.db.client.membership.findMany({
        orderBy: { createdAt: 'asc' },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
              status: true,
              lastLoginAt: true,
            },
          },
        },
      }),
      this.db.client.inviteToken.findMany({
        where: {
          acceptedAt: null,
          revokedAt: null,
          expiresAt: { gt: new Date() },
        },
        select: { id: true, email: true, role: true, expiresAt: true },
        orderBy: { createdAt: 'desc' },
      }),
    ]);
    return { members, invites };
  }

  async invite(email: string, role: MembershipRole) {
    await this.limits.assertCanAddUser();
    return this.invites.send({
      email,
      role,
      tenantId: this.tenantId(),
      createdById: this.cls.get('userId') ?? null,
    });
  }

  async revokeInvite(inviteId: string) {
    const { count } = await this.db.client.inviteToken.updateMany({
      where: { id: inviteId, acceptedAt: null, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    if (count !== 1) throw new NotFoundException('Convite não encontrado');
  }

  /** Muda o papel. A loja nunca fica sem administrador. */
  async updateRole(userId: string, role: MembershipRole) {
    const membership = await this.membership(userId);
    if (
      membership.role === MembershipRole.STORE_ADMIN &&
      role !== MembershipRole.STORE_ADMIN
    ) {
      await this.assertAnotherAdmin(userId);
    }
    await this.db.client.membership.updateMany({
      where: { userId },
      data: { role },
    });
    return this.team();
  }

  /** Remove da equipe. Não remove a si mesmo nem o último administrador. */
  async removeMember(userId: string) {
    if (userId === this.cls.get('userId')) {
      throw new BadRequestException('Você não pode remover a si mesmo');
    }
    const membership = await this.membership(userId);
    if (membership.role === MembershipRole.STORE_ADMIN) {
      await this.assertAnotherAdmin(userId);
    }
    await this.db.client.membership.deleteMany({ where: { userId } });
  }

  private async membership(userId: string) {
    const membership = await this.db.client.membership.findFirst({
      where: { userId },
      select: { role: true },
    });
    if (!membership) throw new NotFoundException('Membro não encontrado');
    return membership;
  }

  private async assertAnotherAdmin(userId: string) {
    const admins = await this.db.client.membership.count({
      where: { role: MembershipRole.STORE_ADMIN, userId: { not: userId } },
    });
    if (admins === 0) {
      throw new BadRequestException(
        'A loja precisa de ao menos um administrador',
      );
    }
  }

  private storefrontUrl(hostname: string): string {
    const scheme = this.config.get('STOREFRONT_ORIGIN_SCHEME', { infer: true });
    const port = this.config.get('STOREFRONT_ORIGIN_PORT', { infer: true });
    return `${scheme}://${hostname}${port ? `:${port}` : ''}`;
  }

  private tenantId(): string {
    const tenantId = this.cls.get('tenantId');
    if (!tenantId) throw new Error('Tenant ausente no contexto');
    return tenantId;
  }
}

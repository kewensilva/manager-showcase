import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { Prisma } from '../../generated/prisma/client';
import {
  LeadStatus,
  MembershipRole,
  ProductStatus,
  StorefrontStatus,
  TenantStatus,
  UserStatus,
} from '../../generated/prisma/enums';
import { SessionsService } from '../auth/sessions.service';
import { InvitesService } from '../invites/invites.service';
import type {
  ListAuditLogsQueryDto,
  ListUsersQueryDto,
} from './dto/members.dto';
import { pageArgs } from './dto/pagination.dto';

const PUBLIC_USER = {
  id: true,
  email: true,
  name: true,
  status: true,
  platformRole: true,
  lastLoginAt: true,
  createdAt: true,
} satisfies Prisma.UserSelect;

/** Usuários, membros, convites, auditoria e indicadores para o Super Admin. */
@Injectable()
export class AdminUsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly invites: InvitesService,
    private readonly sessions: SessionsService,
  ) {}

  // ─── Membros de uma loja ────────────────────────────────────────────────

  async members(tenantId: string) {
    const [memberships, invites] = await Promise.all([
      this.prisma.membership.findMany({
        where: { tenantId },
        include: { user: { select: PUBLIC_USER } },
        orderBy: { createdAt: 'asc' },
      }),
      this.prisma.inviteToken.findMany({
        where: {
          tenantId,
          acceptedAt: null,
          revokedAt: null,
          expiresAt: { gt: new Date() },
        },
        select: {
          id: true,
          email: true,
          role: true,
          expiresAt: true,
          createdAt: true,
        },
        orderBy: { createdAt: 'desc' },
      }),
    ]);
    return { memberships, invites };
  }

  inviteMember(
    tenantId: string,
    email: string,
    role: MembershipRole,
    actorId: string,
  ) {
    return this.invites.send({ email, tenantId, role, createdById: actorId });
  }

  async revokeInvite(tenantId: string, inviteId: string) {
    const { count } = await this.prisma.inviteToken.updateMany({
      where: { id: inviteId, tenantId, acceptedAt: null, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    if (count !== 1) throw new NotFoundException('Convite não encontrado');
  }

  async removeMember(tenantId: string, userId: string) {
    const { count } = await this.prisma.membership.deleteMany({
      where: { tenantId, userId },
    });
    if (count !== 1) throw new NotFoundException('Membro não encontrado');
  }

  // ─── Usuários da plataforma ─────────────────────────────────────────────

  async listUsers(query: ListUsersQueryDto) {
    const search = query.search?.trim();
    const where: Prisma.UserWhereInput = search
      ? {
          OR: [
            { email: { contains: search.toLowerCase() } },
            { name: { contains: search, mode: 'insensitive' } },
          ],
        }
      : {};
    const [items, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        ...pageArgs(query),
        orderBy: { createdAt: 'desc' },
        select: {
          ...PUBLIC_USER,
          memberships: {
            select: {
              role: true,
              tenant: { select: { id: true, name: true, slug: true } },
            },
          },
        },
      }),
      this.prisma.user.count({ where }),
    ]);
    return { items, total, page: query.page, pageSize: query.pageSize };
  }

  /** Bloqueia ou reativa. Bloquear encerra todas as sessões do usuário. */
  async updateUserStatus(
    userId: string,
    status: typeof UserStatus.ACTIVE | typeof UserStatus.BLOCKED,
    actorId: string,
  ) {
    if (userId === actorId) {
      throw new BadRequestException('Você não pode alterar o próprio status');
    }
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { status: true, passwordHash: true },
    });
    if (!user) throw new NotFoundException('Usuário não encontrado');
    if (status === UserStatus.ACTIVE && !user.passwordHash) {
      throw new BadRequestException('Usuário ainda não aceitou o convite');
    }

    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: { status },
      select: PUBLIC_USER,
    });
    if (status === UserStatus.BLOCKED) {
      await this.sessions.revokeAllForUser(userId);
    }
    return updated;
  }

  invitePlatformAdmin(email: string, actorId: string) {
    return this.invites.send({ email, tenantId: null, createdById: actorId });
  }

  // ─── Auditoria e indicadores ────────────────────────────────────────────

  async auditLogs(query: ListAuditLogsQueryDto) {
    const where: Prisma.AuditLogWhereInput = {
      ...(query.tenantId ? { tenantId: query.tenantId } : {}),
      ...(query.action ? { action: { startsWith: query.action } } : {}),
    };
    const [items, total] = await Promise.all([
      this.prisma.auditLog.findMany({
        where,
        ...pageArgs(query),
        orderBy: { createdAt: 'desc' },
        include: {
          actor: { select: { id: true, email: true, name: true } },
          tenant: { select: { id: true, name: true, slug: true } },
        },
      }),
      this.prisma.auditLog.count({ where }),
    ]);
    return { items, total, page: query.page, pageSize: query.pageSize };
  }

  async dashboard() {
    const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const [byStatus, published, activeProducts, leads30d, newLeads, recent] =
      await Promise.all([
        this.prisma.tenant.groupBy({ by: ['status'], _count: { _all: true } }),
        this.prisma.storefront.count({
          where: { status: StorefrontStatus.PUBLISHED },
        }),
        this.prisma.product.count({ where: { status: ProductStatus.ACTIVE } }),
        this.prisma.lead.count({ where: { createdAt: { gte: since } } }),
        this.prisma.lead.count({ where: { status: LeadStatus.NEW } }),
        this.prisma.auditLog.findMany({
          take: 10,
          orderBy: { createdAt: 'desc' },
          include: {
            actor: { select: { email: true, name: true } },
            tenant: { select: { name: true } },
          },
        }),
      ]);

    const tenants = Object.fromEntries(
      Object.values(TenantStatus).map((status) => [
        status,
        byStatus.find((row) => row.status === status)?._count._all ?? 0,
      ]),
    ) as Record<TenantStatus, number>;

    return {
      tenants,
      publishedStorefronts: published,
      activeProducts,
      leadsLast30Days: leads30d,
      newLeads,
      recentActivity: recent,
    };
  }
}

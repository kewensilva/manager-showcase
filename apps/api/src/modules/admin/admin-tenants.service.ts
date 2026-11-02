import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../../config/env.schema';
import { PrismaService } from '../../database/prisma.service';
import { Prisma } from '../../generated/prisma/client';
import {
  DomainStatus,
  DomainType,
  SubscriptionStatus,
  TemplateVersionStatus,
  TenantStatus,
} from '../../generated/prisma/enums';
import { StorageService } from '../storage/storage.service';
import type { Page } from './dto/pagination.dto';
import { pageArgs } from './dto/pagination.dto';
import type { ThemeAssetKind } from './dto/storefront.dto';
import {
  ThemeUploadDto,
  UpdateStoreSettingsDto,
  UpdateStorefrontDto,
  UpdateThemeDto,
} from './dto/storefront.dto';
import { UpdateSubscriptionDto } from './dto/members.dto';
import {
  CreateTenantDto,
  ListTenantsQueryDto,
  UpdateTenantDto,
} from './dto/tenant.dto';
import { RESERVED_SLUGS, canTransition, slugify } from './tenant-rules';

const CURRENT_SUBSCRIPTION = {
  status: { in: [SubscriptionStatus.TRIAL, SubscriptionStatus.ACTIVE] },
};

/**
 * Gestão de lojas pelo Super Admin. Código de plataforma: usa o PrismaService
 * sem escopo e sempre filtra explicitamente pelo tenant da rota.
 */
@Injectable()
export class AdminTenantsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  async list(query: ListTenantsQueryDto): Promise<Page<unknown>> {
    const where: Prisma.TenantWhereInput = {
      ...(query.status ? { status: query.status } : {}),
      ...(query.search
        ? {
            OR: [
              { name: { contains: query.search, mode: 'insensitive' } },
              { slug: { contains: query.search.toLowerCase() } },
              {
                domains: {
                  some: { hostname: { contains: query.search.toLowerCase() } },
                },
              },
            ],
          }
        : {}),
    };
    const [rows, total] = await Promise.all([
      this.prisma.tenant.findMany({
        where,
        ...pageArgs(query),
        orderBy: { createdAt: 'desc' },
        include: {
          storefront: {
            select: {
              status: true,
              templateVersion: {
                select: { version: true, template: { select: { name: true } } },
              },
            },
          },
          domains: { where: { isPrimary: true }, select: { hostname: true } },
          _count: {
            select: { products: true, leads: true, memberships: true },
          },
        },
      }),
      this.prisma.tenant.count({ where }),
    ]);

    const items = rows.map(({ domains, storefront, _count, ...tenant }) => ({
      ...tenant,
      primaryHostname: domains[0]?.hostname ?? null,
      storefrontStatus: storefront?.status ?? null,
      template: storefront?.templateVersion
        ? {
            name: storefront.templateVersion.template.name,
            version: storefront.templateVersion.version,
          }
        : null,
      counts: _count,
    }));
    return { items, total, page: query.page, pageSize: query.pageSize };
  }

  async get(tenantId: string) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      include: {
        storefront: {
          include: { templateVersion: { include: { template: true } } },
        },
        theme: true,
        settings: true,
        domains: { orderBy: [{ isPrimary: 'desc' }, { createdAt: 'asc' }] },
        subscriptions: {
          where: CURRENT_SUBSCRIPTION,
          include: { plan: true },
          take: 1,
        },
        _count: { select: { products: true, leads: true, memberships: true } },
      },
    });
    if (!tenant) throw new NotFoundException('Loja não encontrada');

    const { subscriptions, theme, _count, ...rest } = tenant;
    return {
      ...rest,
      theme: theme && this.withAssetUrls(theme),
      subscription: subscriptions[0] ?? null,
      counts: _count,
    };
  }

  /**
   * Cria a loja em PENDING com vitrine em rascunho, tema e configurações
   * iniciais e o subdomínio da plataforma como domínio principal.
   */
  async create(dto: CreateTenantDto) {
    const slug = dto.slug ?? slugify(dto.name);
    if (slug.length < 3) {
      throw new BadRequestException(
        'Informe um slug com ao menos 3 caracteres',
      );
    }
    if (RESERVED_SLUGS.has(slug)) {
      throw new BadRequestException(`O slug "${slug}" é reservado`);
    }
    const hostname = `${slug}.${this.config.get('PLATFORM_BASE_DOMAIN', { infer: true })}`;

    const taken = await this.prisma.tenant.findFirst({
      where: { OR: [{ slug }, { domains: { some: { hostname } } }] },
      select: { id: true },
    });
    if (taken) throw new ConflictException(`O slug "${slug}" já está em uso`);

    return this.prisma.tenant.create({
      data: {
        slug,
        name: dto.name,
        legalName: dto.legalName,
        document: dto.document,
        status: TenantStatus.PENDING,
        storefront: { create: {} },
        theme: { create: { displayName: dto.name } },
        settings: { create: {} },
        domains: {
          create: {
            hostname,
            type: DomainType.SUBDOMAIN,
            status: DomainStatus.ACTIVE,
            isPrimary: true,
            verifiedAt: new Date(),
          },
        },
      },
    });
  }

  async update(tenantId: string, dto: UpdateTenantDto) {
    await this.ensureTenant(tenantId);
    return this.prisma.tenant.update({ where: { id: tenantId }, data: dto });
  }

  async updateStatus(tenantId: string, status: TenantStatus) {
    const tenant = await this.ensureTenant(tenantId);
    if (tenant.status === status) return tenant;
    if (!canTransition(tenant.status, status)) {
      throw new BadRequestException(
        `Não é possível mudar a loja de ${tenant.status} para ${status}`,
      );
    }
    return this.prisma.tenant.update({
      where: { id: tenantId },
      data: {
        status,
        suspendedAt: status === TenantStatus.SUSPENDED ? new Date() : null,
      },
    });
  }

  /**
   * Associa a versão do template. Trocar de template não altera produtos nem
   * dados comerciais: só a referência da vitrine muda.
   */
  async updateStorefront(tenantId: string, dto: UpdateStorefrontDto) {
    await this.ensureTenant(tenantId);
    const current = await this.prisma.storefront.findUnique({
      where: { tenantId },
      select: { templateVersionId: true },
    });
    const version = await this.prisma.templateVersion.findUnique({
      where: { id: dto.templateVersionId },
      include: { template: { select: { isActive: true } } },
    });
    // Versão descontinuada só pode ser mantida, nunca escolhida de novo.
    const keepingCurrent = current?.templateVersionId === dto.templateVersionId;
    if (
      !version ||
      (!keepingCurrent &&
        (version.status !== TemplateVersionStatus.ACTIVE ||
          !version.template.isActive))
    ) {
      throw new BadRequestException('Versão de template indisponível');
    }
    return this.prisma.storefront.upsert({
      where: { tenantId },
      update: dto,
      create: { tenantId, ...dto },
      include: { templateVersion: { include: { template: true } } },
    });
  }

  async updateTheme(tenantId: string, dto: UpdateThemeDto) {
    await this.ensureTenant(tenantId);
    for (const key of [dto.logoKey, dto.bannerKey, dto.faviconKey]) {
      if (key && !this.storage.belongsToTenant(key, tenantId)) {
        throw new BadRequestException('Arquivo não pertence a esta loja');
      }
    }
    const data = {
      ...dto,
      settings: dto.settings as Prisma.InputJsonObject | undefined,
    };
    const theme = await this.prisma.tenantTheme.upsert({
      where: { tenantId },
      update: data,
      create: { tenantId, ...data },
    });
    return this.withAssetUrls(theme);
  }

  async presignThemeUpload(tenantId: string, dto: ThemeUploadDto) {
    await this.ensureTenant(tenantId);
    return this.storage.presignImageUpload(
      tenantId,
      `branding/${dto.kind}`,
      dto.contentType,
    );
  }

  async updateSettings(tenantId: string, dto: UpdateStoreSettingsDto) {
    await this.ensureTenant(tenantId);
    return this.prisma.storeSettings.upsert({
      where: { tenantId },
      update: dto,
      create: { tenantId, ...dto },
    });
  }

  /** Substitui a assinatura vigente (a anterior é encerrada). */
  async updateSubscription(tenantId: string, dto: UpdateSubscriptionDto) {
    await this.ensureTenant(tenantId);
    const plan = await this.prisma.plan.findUnique({
      where: { id: dto.planId },
      select: { isActive: true },
    });
    if (!plan?.isActive) throw new BadRequestException('Plano indisponível');
    if (dto.endsAt && dto.startsAt && dto.endsAt <= dto.startsAt) {
      throw new BadRequestException('Fim deve ser posterior ao início');
    }

    return this.prisma.$transaction(async (tx) => {
      await tx.subscription.updateMany({
        where: { tenantId, ...CURRENT_SUBSCRIPTION },
        data: { status: SubscriptionStatus.CANCELED, endsAt: new Date() },
      });
      return tx.subscription.create({
        data: {
          tenantId,
          planId: dto.planId,
          status: dto.status,
          startsAt: dto.startsAt ?? new Date(),
          endsAt: dto.endsAt,
          notes: dto.notes,
        },
        include: { plan: true },
      });
    });
  }

  async ensureTenant(tenantId: string) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
    });
    if (!tenant) throw new NotFoundException('Loja não encontrada');
    return tenant;
  }

  private withAssetUrls<
    T extends Record<`${ThemeAssetKind}Key`, string | null>,
  >(theme: T) {
    return {
      ...theme,
      logoUrl: this.storage.publicUrlFor(theme.logoKey),
      bannerUrl: this.storage.publicUrlFor(theme.bannerKey),
      faviconUrl: this.storage.publicUrlFor(theme.faviconKey),
    };
  }
}

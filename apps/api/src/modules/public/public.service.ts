import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  ConfigurationError,
  type ConfigurationSnapshot,
  type ProductAddonView,
  type ProductCardView,
  buildConfiguration,
} from '@manager-showcase/shared/contracts';
import type {
  ProductDetailView,
  ProductPage,
  ProductSpecView,
  SitemapEntry,
  StorefrontView,
} from '@manager-showcase/shared/contracts';
import type { Env } from '../../config/env.schema';
import { TenantPrismaService } from '../../database/tenant-prisma.service';
import { Prisma } from '../../generated/prisma/client';
import {
  LeadSource,
  ProductStatus,
  RegulatoryClass,
  StorefrontEventType,
} from '../../generated/prisma/enums';
import { specValuesOf } from '../store/spec-values';
import { StorageService } from '../storage/storage.service';
import {
  CompareQueryDto,
  CreatePublicLeadDto,
  PublicProductsQueryDto,
} from './dto/public.dto';

/** Status de produto exibidos na vitrine. */
const VISIBLE = { status: ProductStatus.ACTIVE };

const ORDER_BY: Record<string, Prisma.ProductOrderByWithRelationInput[]> = {
  recent: [{ featured: 'desc' }, { createdAt: 'desc' }],
  price_asc: [{ price: { sort: 'asc', nulls: 'last' } }],
  price_desc: [{ price: { sort: 'desc', nulls: 'last' } }],
  range_desc: [{ specification: { rangeKm: { sort: 'desc', nulls: 'last' } } }],
};

const CARD_INCLUDE = {
  images: { orderBy: { position: 'asc' }, take: 1 },
  specification: {
    select: { rangeKm: true, topSpeedKmh: true, regulatoryClass: true },
  },
} satisfies Prisma.ProductInclude;

type CardRow = Prisma.ProductGetPayload<{ include: typeof CARD_INCLUDE }>;

const DETAIL_INCLUDE = {
  images: { orderBy: { position: 'asc' } },
  specification: true,
  colors: { orderBy: { position: 'asc' } },
  addons: { where: { active: true }, orderBy: { position: 'asc' } },
} satisfies Prisma.ProductInclude;

type DetailRow = Prisma.ProductGetPayload<{ include: typeof DETAIL_INCLUDE }>;

/** Enquadramentos que dispensam habilitação (Res. 996, arts. 11 e 12). */
const NO_LICENSE: RegulatoryClass[] = [
  RegulatoryClass.EBIKE,
  RegulatoryClass.SELF_PROPELLED,
];
const LICENSE: RegulatoryClass[] = [
  RegulatoryClass.MOPED,
  RegulatoryClass.MOTORCYCLE,
];

function asRecord(value: Prisma.JsonValue): Record<string, string> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? Object.fromEntries(
        Object.entries(value).filter(
          (entry): entry is [string, string] => typeof entry[1] === 'string',
        ),
      )
    : {};
}

/**
 * Dados públicos da vitrine da loja resolvida pelo PublicStorefrontGuard.
 * Usa o cliente com escopo: toda consulta fica restrita à loja do hostname.
 */
@Injectable()
export class PublicService {
  constructor(
    private readonly db: TenantPrismaService,
    private readonly storage: StorageService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  async storefront(): Promise<StorefrontView> {
    const tenant = await this.db.client.tenant.findFirstOrThrow({
      include: {
        settings: true,
        theme: true,
        storefront: {
          include: { templateVersion: { include: { template: true } } },
        },
        domains: { where: { isPrimary: true }, select: { hostname: true } },
      },
    });
    const { settings, theme, storefront } = tenant;
    const version = storefront?.templateVersion;
    if (!version) throw new NotFoundException('Loja não encontrada');

    const name = theme?.displayName ?? tenant.name;
    return {
      tenantId: tenant.id,
      template: { key: version.template.key, version: version.version },
      store: {
        name,
        whatsappNumber: settings?.whatsappNumber ?? null,
        phone: settings?.phone ?? null,
        email: settings?.email ?? null,
        about: settings?.about ?? null,
        addressLine: settings?.addressLine ?? null,
        city: settings?.city ?? null,
        state: settings?.state ?? null,
        postalCode: settings?.postalCode ?? null,
        openingHours: asRecord(settings?.openingHours ?? {}),
        socialLinks: asRecord(settings?.socialLinks ?? {}),
      },
      theme: {
        displayName: name,
        primaryColor: theme?.primaryColor ?? '#1F6FEB',
        secondaryColor: theme?.secondaryColor ?? '#0D1117',
        logoUrl: this.storage.publicUrlFor(theme?.logoKey),
        bannerUrl: this.storage.publicUrlFor(theme?.bannerKey),
        faviconUrl: this.storage.publicUrlFor(theme?.faviconKey),
        settings: (theme?.settings ?? {}) as Record<string, unknown>,
      },
      seo: {
        title: storefront?.seoTitle || name,
        description:
          storefront?.seoDescription ||
          `Motos, scooters e veículos elétricos na ${name}.`,
        canonicalOrigin: this.originFor(tenant.domains[0]?.hostname),
      },
    };
  }

  async products(query: PublicProductsQueryDto): Promise<ProductPage> {
    const search = query.search;
    const where: Prisma.ProductWhereInput = {
      ...VISIBLE,
      ...(query.category ? { category: query.category } : {}),
      ...(query.minPrice !== undefined || query.maxPrice !== undefined
        ? { price: { gte: query.minPrice, lte: query.maxPrice } }
        : {}),
      ...(query.minRangeKm !== undefined || query.license
        ? {
            specification: {
              ...(query.minRangeKm !== undefined
                ? { rangeKm: { gte: query.minRangeKm } }
                : {}),
              ...(query.license
                ? {
                    regulatoryClass: {
                      in: query.license === 'none' ? NO_LICENSE : LICENSE,
                    },
                  }
                : {}),
            },
          }
        : {}),
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: 'insensitive' } },
              { brand: { contains: search, mode: 'insensitive' } },
              { model: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };
    const [rows, total] = await Promise.all([
      this.db.client.product.findMany({
        where,
        include: CARD_INCLUDE,
        orderBy: ORDER_BY[query.sort] ?? ORDER_BY['recent'],
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.db.client.product.count({ where }),
    ]);
    return {
      items: rows.map((row) => this.toCard(row)),
      total,
      page: query.page,
      pageSize: query.pageSize,
    };
  }

  async product(slug: string): Promise<ProductDetailView> {
    const product = await this.db.client.product.findFirst({
      where: { slug, ...VISIBLE },
      include: DETAIL_INCLUDE,
    });
    if (!product) throw new NotFoundException('Veículo não encontrado');
    return this.toDetail(product);
  }

  /**
   * Veículos do comparador, na ordem pedida. Slugs de outra loja, rascunhos
   * ou inexistentes são omitidos (a vitrine mostra só os que vieram).
   */
  async compare(query: CompareQueryDto): Promise<ProductDetailView[]> {
    const rows = await this.db.client.product.findMany({
      where: { slug: { in: query.slugs }, ...VISIBLE },
      include: DETAIL_INCLUDE,
    });
    const bySlug = new Map(rows.map((row) => [row.slug, row]));
    return query.slugs.flatMap((slug) => {
      const row = bySlug.get(slug);
      return row ? [this.toDetail(row)] : [];
    });
  }

  /**
   * Registra o contato no tenant da vitrine. Envio com o campo-armadilha
   * preenchido é descartado em silêncio (o robô recebe sucesso).
   */
  async createLead(
    dto: CreatePublicLeadDto,
  ): Promise<ConfigurationSnapshot | null> {
    if (dto.website) return null;
    let productId: string | null = null;
    let configuration: ConfigurationSnapshot | null = null;
    if (dto.configuration) {
      const product = dto.productSlug
        ? await this.db.client.product.findFirst({
            where: { slug: dto.productSlug, ...VISIBLE },
            include: DETAIL_INCLUDE,
          })
        : null;
      if (!product) throw new BadRequestException('Veículo não encontrado');
      productId = product.id;
      configuration = this.configure(product, dto.configuration);
    } else if (dto.productSlug) {
      productId = await this.visibleProductId(dto.productSlug);
    }
    await this.db.client.lead.create({
      data: {
        name: dto.name,
        email: dto.email?.toLowerCase(),
        phone: dto.phone,
        message: dto.message,
        productId,
        source: configuration
          ? LeadSource.CONFIGURATOR
          : productId
            ? LeadSource.PRODUCT_PAGE
            : LeadSource.CONTACT_FORM,
        configuration: configuration ?? undefined,
        consentAt: new Date(),
      } as Prisma.LeadUncheckedCreateInput,
    });
    return configuration;
  }

  /**
   * Recalcula a configuração com os preços do banco. O total enviado pelo
   * navegador nunca é usado; escolha de outro veículo é recusada.
   */
  private configure(
    product: DetailRow,
    input: NonNullable<CreatePublicLeadDto['configuration']>,
  ): ConfigurationSnapshot {
    try {
      return buildConfiguration(
        {
          slug: product.slug,
          name: product.name,
          price: product.price?.toString() ?? null,
        },
        product.colors.map((c) => this.toColor(c)),
        product.addons.map((a) => this.toAddon(a)),
        { colorId: input.colorId, addonIds: input.addonIds },
      );
    } catch (error) {
      if (error instanceof ConfigurationError) {
        throw new BadRequestException(error.message);
      }
      throw error;
    }
  }

  private toColor(color: DetailRow['colors'][number]) {
    return {
      id: color.id,
      name: color.name,
      hex: color.hex,
      priceDelta: color.priceDelta.toString(),
      isDefault: color.isDefault,
    };
  }

  private toAddon(addon: DetailRow['addons'][number]): ProductAddonView {
    return {
      id: addon.id,
      kind: addon.kind,
      serviceType: addon.serviceType,
      name: addon.name,
      description: addon.description,
      price: addon.price.toString(),
      months: addon.months,
    };
  }

  /** Clique no WhatsApp: contado como evento, nunca como lead. */
  async whatsappClick(productSlug?: string): Promise<void> {
    const productId = productSlug
      ? await this.visibleProductId(productSlug)
      : null;
    await this.db.client.storefrontEvent.create({
      data: {
        type: StorefrontEventType.WHATSAPP_CLICK,
        productId,
      } as Prisma.StorefrontEventUncheckedCreateInput,
    });
  }

  async sitemap(): Promise<SitemapEntry[]> {
    const products = await this.db.client.product.findMany({
      where: VISIBLE,
      select: { slug: true, updatedAt: true },
      orderBy: { updatedAt: 'desc' },
      take: 5000,
    });
    const latest = products[0]?.updatedAt ?? new Date();
    return [
      { path: '/', updatedAt: latest.toISOString() },
      { path: '/veiculos', updatedAt: latest.toISOString() },
      { path: '/contato', updatedAt: latest.toISOString() },
      ...products.map((p) => ({
        path: `/veiculos/${p.slug}`,
        updatedAt: p.updatedAt.toISOString(),
      })),
    ];
  }

  private async visibleProductId(slug: string): Promise<string | null> {
    const product = await this.db.client.product.findFirst({
      where: { slug, ...VISIBLE },
      select: { id: true },
    });
    return product?.id ?? null;
  }

  private toDetail(product: DetailRow): ProductDetailView {
    const spec = product.specification;
    const specification: ProductSpecView | null = spec && {
      batteryKwh: spec.batteryKwh?.toString() ?? null,
      rangeKm: spec.rangeKm,
      topSpeedKmh: spec.topSpeedKmh,
      motorPowerW: spec.motorPowerW,
      chargingTimeHours: spec.chargingTimeHours?.toString() ?? null,
      weightKg: spec.weightKg?.toString() ?? null,
      details: specValuesOf({
        ...spec,
        // Só os campos de `details`; as colunas já vêm acima.
        batteryKwh: null,
        rangeKm: null,
        topSpeedKmh: null,
        motorPowerW: null,
        chargingTimeHours: null,
        weightKg: null,
      }),
      extra: Array.isArray(spec.extra)
        ? spec.extra.filter(
            (item): item is { label: string; value: string } =>
              !!item &&
              typeof item === 'object' &&
              typeof (item as Record<string, unknown>)['label'] === 'string' &&
              typeof (item as Record<string, unknown>)['value'] === 'string',
          )
        : [],
    };

    return {
      slug: product.slug,
      name: product.name,
      brand: product.brand,
      model: product.model,
      year: product.year,
      category: product.category,
      condition: product.condition,
      price: product.price?.toString() ?? null,
      featured: product.featured,
      rangeKm: spec?.rangeKm ?? null,
      topSpeedKmh: spec?.topSpeedKmh ?? null,
      regulatoryClass: spec?.regulatoryClass ?? null,
      description: product.description,
      images: product.images
        .filter((image) => !image.colorId)
        .map((image) => this.toImage(image)),
      specification,
      colors: product.colors.map((color) => ({
        ...this.toColor(color),
        images: product.images
          .filter((image) => image.colorId === color.id)
          .map((image) => this.toImage(image)),
      })),
      addons: product.addons.map((addon) => this.toAddon(addon)),
      updatedAt: product.updatedAt.toISOString(),
    };
  }

  private toImage(image: { storageKey: string; altText: string | null }) {
    return {
      url: this.storage.publicUrlFor(image.storageKey) as string,
      altText: image.altText,
    };
  }

  private toCard(row: CardRow): ProductCardView {
    const cover = row.images[0];
    return {
      slug: row.slug,
      name: row.name,
      brand: row.brand,
      model: row.model,
      year: row.year,
      category: row.category,
      condition: row.condition,
      price: row.price?.toString() ?? null,
      featured: row.featured,
      cover: cover
        ? {
            url: this.storage.publicUrlFor(cover.storageKey) as string,
            altText: cover.altText,
          }
        : null,
      rangeKm: row.specification?.rangeKm ?? null,
      topSpeedKmh: row.specification?.topSpeedKmh ?? null,
      regulatoryClass: row.specification?.regulatoryClass ?? null,
    };
  }

  private originFor(hostname: string | undefined): string {
    const scheme = this.config.get('STOREFRONT_ORIGIN_SCHEME', { infer: true });
    const port = this.config.get('STOREFRONT_ORIGIN_PORT', { infer: true });
    return `${scheme}://${hostname ?? 'localhost'}${port ? `:${port}` : ''}`;
  }
}

import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { classifyVehicle } from '@manager-showcase/shared/vehicle';
import { ClsService } from 'nestjs-cls';
import type { RequestContext } from '../../common/context/request-context';
import { TenantPrismaService } from '../../database/tenant-prisma.service';
import { Prisma } from '../../generated/prisma/client';
import { ProductStatus } from '../../generated/prisma/enums';
import { slugify } from '../admin/tenant-rules';
import { pageArgs } from '../admin/dto/pagination.dto';
import { ImageContentType, StorageService } from '../storage/storage.service';
import {
  AddProductImageDto,
  CreateProductDto,
  ListStoreProductsQueryDto,
  SaveCustomizationDto,
  SpecificationDto,
  UpdateProductDto,
  UpdateProductImageDto,
} from './dto/product.dto';
import { PlanLimitsService } from './plan-limits.service';
import { specValuesOf } from './spec-values';

/** Máximo de fotos por veículo. */
export const MAX_IMAGES = 12;

const DETAIL_INCLUDE = {
  images: { orderBy: { position: 'asc' } },
  specification: true,
  colors: { orderBy: { position: 'asc' } },
  addons: { orderBy: { position: 'asc' } },
} satisfies Prisma.ProductInclude;

type DetailRow = Prisma.ProductGetPayload<{ include: typeof DETAIL_INCLUDE }>;

const decimal = (value: number | null | undefined) =>
  value === undefined
    ? undefined
    : value === null
      ? null
      : new Prisma.Decimal(String(value));

/**
 * Catálogo da loja da requisição (painel do lojista). Todas as consultas usam
 * o cliente com escopo: um produto de outra loja simplesmente não existe aqui.
 */
@Injectable()
export class StoreProductsService {
  constructor(
    private readonly db: TenantPrismaService,
    private readonly storage: StorageService,
    private readonly limits: PlanLimitsService,
    private readonly cls: ClsService<RequestContext>,
  ) {}

  async list(query: ListStoreProductsQueryDto) {
    const where: Prisma.ProductWhereInput = {
      ...(query.status
        ? { status: query.status }
        : { status: { not: ProductStatus.ARCHIVED } }),
      ...(query.category ? { category: query.category } : {}),
      ...(query.search
        ? {
            OR: [
              { name: { contains: query.search, mode: 'insensitive' } },
              { brand: { contains: query.search, mode: 'insensitive' } },
              { model: { contains: query.search, mode: 'insensitive' } },
              { slug: { contains: query.search.toLowerCase() } },
            ],
          }
        : {}),
    };
    const [rows, total] = await Promise.all([
      this.db.client.product.findMany({
        where,
        ...pageArgs(query),
        orderBy: { updatedAt: 'desc' },
        include: {
          images: { orderBy: { position: 'asc' }, take: 1 },
          _count: { select: { images: true, leads: true } },
        },
      }),
      this.db.client.product.count({ where }),
    ]);
    const items = rows.map(({ images, _count, ...product }) => ({
      ...product,
      coverUrl: this.storage.publicUrlFor(images[0]?.storageKey),
      imagesCount: _count.images,
      leadsCount: _count.leads,
    }));
    return { items, total, page: query.page, pageSize: query.pageSize };
  }

  async get(id: string) {
    const product = await this.db.client.product.findUnique({
      where: { id },
      include: DETAIL_INCLUDE,
    });
    if (!product) throw new NotFoundException('Produto não encontrado');
    return this.toDetail(product);
  }

  /** Cria em rascunho. Respeita o limite de produtos do plano. */
  async create(dto: CreateProductDto) {
    await this.limits.assertCanAddProduct();
    const { specification, price, slug, ...data } = dto;
    const product = await this.db.client.product.create({
      data: {
        ...data,
        price: decimal(price),
        slug: await this.availableSlug(slug ?? slugify(dto.name)),
        status: ProductStatus.DRAFT,
      } as Prisma.ProductUncheckedCreateInput,
    });
    if (specification) await this.saveSpecification(product.id, specification);
    return this.get(product.id);
  }

  async update(id: string, dto: UpdateProductDto) {
    await this.ensure(id);
    const { specification, price, slug, ...data } = dto;
    if (slug) {
      const taken = await this.db.client.product.findFirst({
        where: { slug, id: { not: id } },
        select: { id: true },
      });
      if (taken)
        throw new ConflictException(
          `O endereço "${slug}" já é usado por outro produto`,
        );
    }
    await this.db.client.product.update({
      where: { id },
      data: { ...data, slug, price: decimal(price) },
    });
    if (specification) await this.saveSpecification(id, specification);
    return this.get(id);
  }

  /**
   * Muda o status. Arquivar tira o produto da vitrine e do limite do plano;
   * desarquivar volta para rascunho e volta a contar no limite.
   */
  async updateStatus(id: string, status: ProductStatus) {
    const product = await this.ensure(id);
    if (product.status === status) return this.get(id);
    if (product.status === ProductStatus.ARCHIVED) {
      await this.limits.assertCanAddProduct();
    }
    await this.db.client.product.update({
      where: { id },
      data: {
        status,
        archivedAt: status === ProductStatus.ARCHIVED ? new Date() : null,
      },
    });
    return this.get(id);
  }

  // ─── Imagens ────────────────────────────────────────────────────────────

  async presignImage(id: string, contentType: string) {
    await this.ensure(id);
    await this.assertImageRoom(id);
    return this.storage.presignImageUpload(
      this.tenantId(),
      `products/${id}`,
      contentType as ImageContentType,
    );
  }

  /** Registra a imagem já enviada ao storage. Vai para o fim da galeria. */
  async addImage(id: string, dto: AddProductImageDto) {
    await this.ensure(id);
    if (
      !dto.storageKey.startsWith(
        `${this.storage.tenantPrefix(this.tenantId())}products/${id}/`,
      ) ||
      dto.storageKey.includes('..')
    ) {
      throw new BadRequestException('Arquivo não pertence a este produto');
    }
    await this.assertImageRoom(id);
    const last = await this.db.client.productImage.findFirst({
      where: { productId: id },
      orderBy: { position: 'desc' },
      select: { position: true },
    });
    await this.db.client.productImage.create({
      data: {
        productId: id,
        storageKey: dto.storageKey,
        altText: dto.altText ?? null,
        position: last ? last.position + 1 : 0,
      } as Prisma.ProductImageUncheckedCreateInput,
    });
    await this.touch(id);
    return this.get(id);
  }

  async updateImage(id: string, imageId: string, dto: UpdateProductImageDto) {
    if (dto.colorId) {
      const color = await this.db.client.productColor.findFirst({
        where: { id: dto.colorId, productId: id },
        select: { id: true },
      });
      if (!color)
        throw new BadRequestException('Cor não pertence a este produto');
    }
    const { count } = await this.db.client.productImage.updateMany({
      where: { id: imageId, productId: id },
      data: { altText: dto.altText, colorId: dto.colorId },
    });
    if (count !== 1) throw new NotFoundException('Imagem não encontrada');
    return this.get(id);
  }

  // ─── Configurador ───────────────────────────────────────────────────────

  /**
   * Substitui cores e adicionais do veículo pelo que veio, na ordem enviada.
   * Itens com `id` são atualizados; sem `id`, criados; os que ficaram de fora
   * são apagados (fotos da cor apagada viram fotos gerais). Leads antigos não
   * mudam: guardam a configuração congelada.
   */
  async saveCustomization(id: string, dto: SaveCustomizationDto) {
    await this.ensure(id);
    const [colors, addons] = await Promise.all([
      this.db.client.productColor.findMany({
        where: { productId: id },
        select: { id: true },
      }),
      this.db.client.productAddon.findMany({
        where: { productId: id },
        select: { id: true },
      }),
    ]);
    const colorIds = new Set(colors.map((c) => c.id));
    const addonIds = new Set(addons.map((a) => a.id));
    const sent = (
      items: { id?: string }[],
      known: Set<string>,
      label: string,
    ) => {
      const ids = items.flatMap((item) => (item.id ? [item.id] : []));
      if (new Set(ids).size !== ids.length || ids.some((i) => !known.has(i))) {
        throw new BadRequestException(`${label} não pertence a este produto`);
      }
      return new Set(ids);
    };
    const keptColors = sent(dto.colors, colorIds, 'Cor');
    const keptAddons = sent(dto.addons, addonIds, 'Item');
    const removedColors = [...colorIds].filter((c) => !keptColors.has(c));
    const removedAddons = [...addonIds].filter((a) => !keptAddons.has(a));
    // Uma cor padrão: a marcada ou, sem marcação, a primeira.
    const defaultIndex = Math.max(
      0,
      dto.colors.findIndex((c) => c.isDefault),
    );

    const db = this.db.client;
    await db.$transaction([
      db.productImage.updateMany({
        where: { productId: id, colorId: { in: removedColors } },
        data: { colorId: null },
      }),
      db.productColor.deleteMany({ where: { id: { in: removedColors } } }),
      // O índice parcial admite só uma cor padrão: desmarca antes.
      db.productColor.updateMany({
        where: { productId: id },
        data: { isDefault: false },
      }),
      ...dto.colors.map((color, position) => {
        const data = {
          name: color.name,
          hex: color.hex.toUpperCase(),
          priceDelta: new Prisma.Decimal(String(color.priceDelta)),
          isDefault: position === defaultIndex,
          position,
        };
        return color.id
          ? db.productColor.update({ where: { id: color.id }, data })
          : db.productColor.create({
              data: {
                ...data,
                productId: id,
              } as Prisma.ProductColorUncheckedCreateInput,
            });
      }),
      db.productAddon.deleteMany({ where: { id: { in: removedAddons } } }),
      ...dto.addons.map((addon, position) => {
        const data = {
          kind: addon.kind,
          serviceType:
            addon.kind === 'SERVICE' ? (addon.serviceType ?? null) : null,
          name: addon.name,
          description: addon.description ?? null,
          price: new Prisma.Decimal(String(addon.price)),
          months: addon.months ?? null,
          active: addon.active ?? true,
          position,
        };
        return addon.id
          ? db.productAddon.update({ where: { id: addon.id }, data })
          : db.productAddon.create({
              data: {
                ...data,
                productId: id,
              } as Prisma.ProductAddonUncheckedCreateInput,
            });
      }),
    ]);
    await this.touch(id);
    return this.get(id);
  }

  /** Recebe todos os ids na nova ordem; o primeiro vira a capa. */
  async reorderImages(id: string, imageIds: string[]) {
    await this.ensure(id);
    const images = await this.db.client.productImage.findMany({
      where: { productId: id },
      select: { id: true },
    });
    const current = new Set(images.map((i) => i.id));
    if (
      imageIds.length !== current.size ||
      imageIds.some((i) => !current.has(i))
    ) {
      throw new BadRequestException(
        'Envie todas as imagens do produto, sem repetir',
      );
    }
    await this.db.client.$transaction(
      imageIds.map((imageId, position) =>
        this.db.client.productImage.updateMany({
          where: { id: imageId, productId: id },
          data: { position },
        }),
      ),
    );
    await this.touch(id);
    return this.get(id);
  }

  async removeImage(id: string, imageId: string) {
    const image = await this.db.client.productImage.findFirst({
      where: { id: imageId, productId: id },
      select: { storageKey: true },
    });
    if (!image) throw new NotFoundException('Imagem não encontrada');
    await this.db.client.productImage.deleteMany({
      where: { id: imageId, productId: id },
    });
    await this.storage.deleteObject(image.storageKey);
    // Mantém as posições contíguas (0, 1, 2…).
    const rest = await this.db.client.productImage.findMany({
      where: { productId: id },
      orderBy: { position: 'asc' },
      select: { id: true },
    });
    await this.db.client.$transaction(
      rest.map((image, position) =>
        this.db.client.productImage.updateMany({
          where: { id: image.id },
          data: { position },
        }),
      ),
    );
    await this.touch(id);
    return this.get(id);
  }

  // ─── Auxiliares ─────────────────────────────────────────────────────────

  private async ensure(id: string) {
    const product = await this.db.client.product.findUnique({
      where: { id },
      select: { id: true, status: true },
    });
    if (!product) throw new NotFoundException('Produto não encontrado');
    return product;
  }

  private async assertImageRoom(id: string) {
    const count = await this.db.client.productImage.count({
      where: { productId: id },
    });
    if (count >= MAX_IMAGES) {
      throw new BadRequestException(
        `Cada veículo pode ter até ${MAX_IMAGES} fotos`,
      );
    }
  }

  /** Atualiza `updatedAt` (sitemap e listagem por recência). */
  private async touch(id: string) {
    await this.db.client.product.update({
      where: { id },
      data: { updatedAt: new Date() },
    });
  }

  private async saveSpecification(productId: string, spec: SpecificationDto) {
    const details =
      spec.details &&
      Object.fromEntries(
        Object.entries(spec.details).filter(([, value]) => value !== null),
      );
    const data = {
      ...(details ? { details } : {}),
      batteryKwh: decimal(spec.batteryKwh),
      rangeKm: spec.rangeKm,
      topSpeedKmh: spec.topSpeedKmh,
      motorPowerW: spec.motorPowerW,
      chargingTimeHours: decimal(spec.chargingTimeHours),
      weightKg: decimal(spec.weightKg),
      ...(spec.extra
        ? { extra: spec.extra.map(({ label, value }) => ({ label, value })) }
        : {}),
    };
    const saved = await this.db.client.productSpecification.upsert({
      where: { productId },
      update: data,
      create: {
        productId,
        ...data,
      } as Prisma.ProductSpecificationUncheckedCreateInput,
    });
    // Enquadramento sobre a ficha completa (campos não enviados continuam).
    const classification = classifyVehicle(specValuesOf(saved));
    if (classification.class !== saved.regulatoryClass) {
      await this.db.client.productSpecification.update({
        where: { productId },
        data: { regulatoryClass: classification.class },
      });
    }
  }

  /** "volt-city" ou, se ocupado, "volt-city-2", "volt-city-3"… */
  private async availableSlug(base: string): Promise<string> {
    const root = base || 'veiculo';
    const taken = new Set(
      (
        await this.db.client.product.findMany({
          where: { slug: { startsWith: root } },
          select: { slug: true },
        })
      ).map((p) => p.slug),
    );
    if (!taken.has(root)) return root;
    for (let n = 2; ; n++) {
      const candidate = `${root}-${n}`;
      if (!taken.has(candidate)) return candidate;
    }
  }

  private tenantId(): string {
    const tenantId = this.cls.get('tenantId');
    if (!tenantId) throw new Error('Tenant ausente no contexto');
    return tenantId;
  }

  private toDetail(product: DetailRow) {
    const { images, specification, ...rest } = product;
    return {
      ...rest,
      images: images.map((image) => ({
        ...image,
        url: this.storage.publicUrlFor(image.storageKey),
      })),
      specification,
    };
  }
}

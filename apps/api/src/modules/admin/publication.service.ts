import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import {
  DomainStatus,
  ProductStatus,
  StorefrontStatus,
  TenantStatus,
} from '../../generated/prisma/enums';

export interface ChecklistItem {
  key: string;
  label: string;
  ok: boolean;
  /** Obrigatório para publicar; os demais são recomendações. */
  required: boolean;
}

export interface Publication {
  status: StorefrontStatus;
  publishedAt: Date | null;
  /** Todos os itens obrigatórios atendidos. */
  ready: boolean;
  items: ChecklistItem[];
}

/**
 * Publicação da vitrine pelo Super Admin (passos 7–8 da seção 13): valida os
 * requisitos e publica ou despublica. O lojista nunca publica.
 */
@Injectable()
export class PublicationService {
  constructor(private readonly prisma: PrismaService) {}

  async checklist(tenantId: string): Promise<Publication> {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      select: {
        status: true,
        storefront: {
          select: { status: true, publishedAt: true, templateVersionId: true },
        },
        theme: { select: { logoKey: true } },
        settings: {
          select: { whatsappNumber: true, phone: true, email: true },
        },
        domains: { where: { isPrimary: true }, select: { status: true } },
        _count: {
          select: { products: { where: { status: ProductStatus.ACTIVE } } },
        },
      },
    });
    if (!tenant?.storefront) throw new NotFoundException('Loja não encontrada');

    const s = tenant.settings;
    const items: ChecklistItem[] = [
      {
        key: 'tenant',
        label: 'Loja ativa',
        ok: tenant.status === TenantStatus.ACTIVE,
        required: true,
      },
      {
        key: 'template',
        label: 'Template escolhido',
        ok: !!tenant.storefront.templateVersionId,
        required: true,
      },
      {
        key: 'domain',
        label: 'Domínio principal ativo',
        ok: tenant.domains[0]?.status === DomainStatus.ACTIVE,
        required: true,
      },
      {
        key: 'contact',
        label: 'WhatsApp, telefone ou e-mail de contato',
        ok: !!(s?.whatsappNumber || s?.phone || s?.email),
        required: true,
      },
      {
        key: 'products',
        label: 'Ao menos um veículo ativo',
        ok: tenant._count.products > 0,
        required: false,
      },
      {
        key: 'logo',
        label: 'Logotipo enviado',
        ok: !!tenant.theme?.logoKey,
        required: false,
      },
    ];
    return {
      status: tenant.storefront.status,
      publishedAt: tenant.storefront.publishedAt,
      ready: items.every((item) => item.ok || !item.required),
      items,
    };
  }

  async publish(tenantId: string): Promise<Publication> {
    const current = await this.checklist(tenantId);
    if (!current.ready) {
      const missing = current.items
        .filter((item) => item.required && !item.ok)
        .map((item) => item.label);
      throw new BadRequestException(
        `Falta para publicar: ${missing.join('; ')}`,
      );
    }
    await this.prisma.storefront.update({
      where: { tenantId },
      data: { status: StorefrontStatus.PUBLISHED, publishedAt: new Date() },
    });
    return this.checklist(tenantId);
  }

  async unpublish(tenantId: string): Promise<Publication> {
    const current = await this.checklist(tenantId);
    if (current.status !== StorefrontStatus.PUBLISHED) {
      throw new BadRequestException('A vitrine não está publicada');
    }
    await this.prisma.storefront.update({
      where: { tenantId },
      data: { status: StorefrontStatus.UNPUBLISHED, unpublishedAt: new Date() },
    });
    return this.checklist(tenantId);
  }
}

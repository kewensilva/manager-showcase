import { Injectable, NotFoundException } from '@nestjs/common';
import { TenantPrismaService } from '../../database/tenant-prisma.service';
import { ProductStatus } from '../../generated/prisma/enums';

/**
 * Catálogo da loja da requisição. Todas as consultas passam pelo cliente com
 * escopo de tenant. CRUD completo na Fase 5.
 */
@Injectable()
export class ProductsService {
  constructor(private readonly db: TenantPrismaService) {}

  list(status?: ProductStatus) {
    return this.db.client.product.findMany({
      where: status ? { status } : {},
      include: {
        images: { orderBy: { position: 'asc' }, take: 1 },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async get(id: string) {
    const product = await this.db.client.product.findUnique({
      where: { id },
      include: {
        images: { orderBy: { position: 'asc' } },
        specification: true,
      },
    });
    if (!product) throw new NotFoundException('Produto não encontrado');
    return product;
  }

  /** Lança P2025 (→ 404) se o produto não existir nesta loja. */
  updateStatus(id: string, status: ProductStatus) {
    return this.db.client.product.update({
      where: { id },
      data: {
        status,
        archivedAt: status === ProductStatus.ARCHIVED ? new Date() : null,
      },
    });
  }
}

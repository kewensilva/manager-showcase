import { Injectable, NotFoundException } from '@nestjs/common';
import { TenantPrismaService } from '../../database/tenant-prisma.service';
import { Prisma } from '../../generated/prisma/client';
import { LeadStatus } from '../../generated/prisma/enums';
import { pageArgs } from '../admin/dto/pagination.dto';
import { ListLeadsQueryDto } from './dto/store.dto';

const INCLUDE = {
  product: { select: { id: true, name: true, slug: true } },
} satisfies Prisma.LeadInclude;

/** Contatos recebidos pela vitrine da loja ativa. */
@Injectable()
export class StoreLeadsService {
  constructor(private readonly db: TenantPrismaService) {}

  async list(query: ListLeadsQueryDto) {
    const search = query.search;
    const digits = search?.replace(/\D/g, '');
    const where: Prisma.LeadWhereInput = {
      ...(query.status ? { status: query.status } : {}),
      ...(query.productId ? { productId: query.productId } : {}),
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: 'insensitive' } },
              { email: { contains: search.toLowerCase() } },
              ...(digits ? [{ phone: { contains: digits } }] : []),
            ],
          }
        : {}),
    };
    const [items, total, counts] = await Promise.all([
      this.db.client.lead.findMany({
        where,
        include: INCLUDE,
        orderBy: { createdAt: 'desc' },
        ...pageArgs(query),
      }),
      this.db.client.lead.count({ where }),
      this.db.client.lead.groupBy({ by: ['status'], _count: { _all: true } }),
    ]);
    const byStatus = Object.fromEntries(
      Object.values(LeadStatus).map((status) => [
        status,
        counts.find((c) => c.status === status)?._count._all ?? 0,
      ]),
    );
    return {
      items,
      total,
      page: query.page,
      pageSize: query.pageSize,
      byStatus,
    };
  }

  async get(id: string) {
    const lead = await this.db.client.lead.findUnique({
      where: { id },
      include: INCLUDE,
    });
    if (!lead) throw new NotFoundException('Lead não encontrado');
    return lead;
  }

  /**
   * Exclusão a pedido do titular (LGPD). Apaga o registro de vez; a auditoria
   * guarda só o id, sem dados pessoais. Lança P2025 (→ 404) se não for da loja.
   */
  async remove(id: string): Promise<void> {
    await this.db.client.lead.delete({ where: { id } });
  }

  /** Lança P2025 (→ 404) se o lead não existir nesta loja. */
  updateStatus(id: string, status: LeadStatus) {
    return this.db.client.lead.update({
      where: { id },
      data: { status },
      include: INCLUDE,
    });
  }
}

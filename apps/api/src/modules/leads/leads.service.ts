import { Injectable } from '@nestjs/common';
import { TenantPrismaService } from '../../database/tenant-prisma.service';
import { LeadStatus } from '../../generated/prisma/enums';

/** Leads da loja da requisição. Gestão completa na Fase 5. */
@Injectable()
export class LeadsService {
  constructor(private readonly db: TenantPrismaService) {}

  list(status?: LeadStatus) {
    return this.db.client.lead.findMany({
      where: status ? { status } : {},
      include: { product: { select: { id: true, name: true, slug: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  /** Lança P2025 (→ 404) se o lead não existir nesta loja. */
  updateStatus(id: string, status: LeadStatus) {
    return this.db.client.lead.update({ where: { id }, data: { status } });
  }
}

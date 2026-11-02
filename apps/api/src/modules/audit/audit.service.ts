import { Injectable } from '@nestjs/common';
import { ClsService } from 'nestjs-cls';
import type { RequestContext } from '../../common/context/request-context';
import { PrismaService } from '../../database/prisma.service';
import { Prisma } from '../../generated/prisma/client';

export interface AuditEntry {
  /** Ex.: "product.status.update", "tenant.suspend". */
  action: string;
  entityType: string;
  entityId?: string | null;
  /** Padrão: tenant da requisição atual. */
  tenantId?: string | null;
  /** Padrão: usuário autenticado da requisição atual. */
  actorUserId?: string | null;
  metadata?: Prisma.InputJsonObject;
}

/**
 * Registra ações relevantes. Ator, IP e user agent vêm do contexto da
 * requisição quando não informados.
 */
@Injectable()
export class AuditService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cls: ClsService<RequestContext>,
  ) {}

  async record(entry: AuditEntry): Promise<void> {
    await this.prisma.auditLog.create({
      data: {
        action: entry.action,
        entityType: entry.entityType,
        entityId: entry.entityId ?? null,
        tenantId:
          entry.tenantId !== undefined
            ? entry.tenantId
            : (this.cls.get('tenantId') ?? null),
        actorUserId:
          entry.actorUserId !== undefined
            ? entry.actorUserId
            : (this.cls.get('userId') ?? null),
        metadata: entry.metadata ?? {},
        ip: this.cls.get('ip') ?? null,
        userAgent: this.cls.get('userAgent') ?? null,
      },
    });
  }
}

import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { Observable, concatMap } from 'rxjs';
import { Prisma } from '../../generated/prisma/client';
import type { AuditedOptions } from './audited.decorator';
import { AuditService } from './audit.service';

export const AUDIT_KEY = 'audit';

function param(request: Request, name: string | undefined): string | null {
  if (!name) return null;
  const value = request.params[name];
  return typeof value === 'string' ? value : null;
}

function resultId(result: unknown): string | null {
  if (result && typeof result === 'object' && 'id' in result) {
    const id = (result as { id: unknown }).id;
    return typeof id === 'string' ? id : null;
  }
  return null;
}

@Injectable()
export class AuditInterceptor implements NestInterceptor {
  constructor(
    private readonly reflector: Reflector,
    private readonly audit: AuditService,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const options = this.reflector.get<AuditedOptions | undefined>(
      AUDIT_KEY,
      context.getHandler(),
    );
    if (!options) return next.handle();

    const request = context.switchToHttp().getRequest<Request>();

    return next.handle().pipe(
      concatMap(async (result) => {
        const entityId = options.entityIdFromResult
          ? resultId(result)
          : param(request, options.entityIdParam ?? 'id');
        const tenantId = options.tenantIdParam
          ? param(request, options.tenantIdParam)
          : options.entityIdFromResult && options.entityType === 'Tenant'
            ? entityId
            : undefined;
        await this.audit.record({
          action: options.action,
          entityType: options.entityType,
          entityId,
          tenantId,
          metadata: options.includeBody
            ? { body: request.body as Prisma.InputJsonObject }
            : undefined,
        });
        return result;
      }),
    );
  }
}

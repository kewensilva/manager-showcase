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
    const entityId =
      typeof request.params['id'] === 'string' ? request.params['id'] : null;

    return next.handle().pipe(
      concatMap(async (result) => {
        await this.audit.record({
          action: options.action,
          entityType: options.entityType,
          entityId,
          metadata: options.includeBody
            ? { body: request.body as Prisma.InputJsonObject }
            : undefined,
        });
        return result;
      }),
    );
  }
}

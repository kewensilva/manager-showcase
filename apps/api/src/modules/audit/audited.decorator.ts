import { SetMetadata, UseInterceptors, applyDecorators } from '@nestjs/common';
import { AUDIT_KEY, AuditInterceptor } from './audit.interceptor';

export interface AuditedOptions {
  action: string;
  entityType: string;
  /** Inclui o corpo da requisição nos metadados. Não use com dados sensíveis. */
  includeBody?: boolean;
}

/**
 * Registra a ação em AuditLog quando o handler conclui com sucesso.
 * O `entityId` vem do parâmetro de rota `:id`, se existir.
 */
export const Audited = (options: AuditedOptions) =>
  applyDecorators(
    SetMetadata(AUDIT_KEY, options),
    UseInterceptors(AuditInterceptor),
  );

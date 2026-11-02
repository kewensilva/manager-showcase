import { SetMetadata, UseInterceptors, applyDecorators } from '@nestjs/common';
import { AUDIT_KEY, AuditInterceptor } from './audit.interceptor';

export interface AuditedOptions {
  action: string;
  entityType: string;
  /** Parâmetro de rota com o id da entidade. Padrão: `id`. */
  entityIdParam?: string;
  /** Usa `id` do valor retornado pelo handler (ex.: criação). */
  entityIdFromResult?: boolean;
  /**
   * Parâmetro de rota com a loja afetada (rotas do Super Admin). Sem ele,
   * usa a loja do contexto da requisição.
   */
  tenantIdParam?: string;
  /** Inclui o corpo da requisição nos metadados. Não use com dados sensíveis. */
  includeBody?: boolean;
}

/** Registra a ação em AuditLog quando o handler conclui com sucesso. */
export const Audited = (options: AuditedOptions) =>
  applyDecorators(
    SetMetadata(AUDIT_KEY, options),
    UseInterceptors(AuditInterceptor),
  );

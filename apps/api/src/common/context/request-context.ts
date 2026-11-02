import { ClsStore } from 'nestjs-cls';

/**
 * Dados da requisição atual, acessíveis em qualquer serviço via ClsService.
 *
 * `tenantId` só é preenchido por guards que validaram o vínculo do usuário
 * com a loja (StoreAccessGuard) — nunca a partir de dados enviados pelo cliente.
 */
export interface RequestContext extends ClsStore {
  userId?: string;
  tenantId?: string;
  ip?: string;
  userAgent?: string;
}

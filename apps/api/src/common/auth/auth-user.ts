import type { Request } from 'express';
import type {
  MembershipRole,
  PlatformRole,
} from '../../generated/prisma/enums';

/** Conteúdo do access token (JWT). */
export interface AccessTokenPayload {
  /** ID do usuário. */
  sub: string;
  /** Papel de plataforma, quando houver. */
  pr?: PlatformRole;
  /** Loja ativa da sessão, quando houver. */
  tid?: string;
}

/** Usuário autenticado, anexado à requisição pelo JwtAuthGuard. */
export interface AuthUser {
  userId: string;
  platformRole: PlatformRole | null;
  /** Loja ativa declarada no token; validada pelo StoreAccessGuard. */
  activeTenantId: string | null;
}

/** Vínculo validado com a loja ativa, anexado pelo StoreAccessGuard. */
export interface ActiveMembership {
  tenantId: string;
  role: MembershipRole;
}

export interface AuthenticatedRequest extends Request {
  user?: AuthUser;
  membership?: ActiveMembership;
}

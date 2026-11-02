import { InjectionToken } from '@angular/core';
import type {
  MembershipRole,
  PlatformRole,
} from '@manager-showcase/shared/contracts';

/** Prefixo da API. Em desenvolvimento o dev-server faz proxy de /api. */
export const API_BASE_URL = new InjectionToken<string>('API_BASE_URL', {
  providedIn: 'root',
  factory: () => '/api',
});

export interface MembershipView {
  tenantId: string;
  tenantName: string;
  tenantSlug: string;
  role: MembershipRole;
}

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  platformRole: PlatformRole | null;
}

/** Resposta de login, refresh e troca de loja. */
export interface SessionView {
  accessToken: string;
  expiresIn: number;
  user: SessionUser;
  memberships: MembershipView[];
  activeTenantId: string | null;
}

export interface InvitePreview {
  email: string;
  tenantName: string | null;
  role: MembershipRole | null;
  platformAdmin: boolean;
  existingAccount: boolean;
}

/** Exigência de perfil de cada painel. */
export type PanelAudience = 'platform' | 'store';

export function sessionFitsAudience(
  session: SessionView,
  audience: PanelAudience,
): boolean {
  return audience === 'platform'
    ? session.user.platformRole === 'SUPER_ADMIN'
    : session.memberships.length > 0;
}

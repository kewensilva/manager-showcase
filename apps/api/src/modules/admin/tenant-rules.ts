import { TenantStatus } from '../../generated/prisma/enums';

/** Transições permitidas de status da loja. CANCELED é final. */
export const TENANT_TRANSITIONS: Record<TenantStatus, TenantStatus[]> = {
  PENDING: [TenantStatus.ACTIVE, TenantStatus.CANCELED],
  ACTIVE: [TenantStatus.SUSPENDED, TenantStatus.CANCELED],
  SUSPENDED: [TenantStatus.ACTIVE, TenantStatus.CANCELED],
  CANCELED: [],
};

export function canTransition(from: TenantStatus, to: TenantStatus): boolean {
  return TENANT_TRANSITIONS[from].includes(to);
}

/** Subdomínios que não podem virar slug de loja. */
export const RESERVED_SLUGS = new Set([
  'www',
  'api',
  'app',
  'admin',
  'master',
  'painel',
  'loja',
  'lojas',
  'store',
  'static',
  'assets',
  'cdn',
  'mail',
  'email',
  'smtp',
  'status',
  'docs',
  'help',
  'suporte',
  'blog',
]);

/** Gera slug a partir do nome: "Volt Motos SP" → "volt-motos-sp". */
export function slugify(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 63)
    .replace(/-+$/g, '');
}

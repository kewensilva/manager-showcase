/** Rótulos e tons de status exibidos no painel. */

export type Tone = 'ok' | 'warn' | 'danger' | 'neutral';

interface Label {
  label: string;
  tone: Tone;
}

const TENANT: Record<string, Label> = {
  PENDING: { label: 'Pendente', tone: 'warn' },
  ACTIVE: { label: 'Ativa', tone: 'ok' },
  SUSPENDED: { label: 'Suspensa', tone: 'danger' },
  CANCELED: { label: 'Cancelada', tone: 'neutral' },
};

const STOREFRONT: Record<string, Label> = {
  DRAFT: { label: 'Rascunho', tone: 'neutral' },
  READY: { label: 'Pronta', tone: 'warn' },
  PUBLISHED: { label: 'Publicada', tone: 'ok' },
  UNPUBLISHED: { label: 'Despublicada', tone: 'danger' },
};

const DOMAIN: Record<string, Label> = {
  PENDING: { label: 'Pendente', tone: 'warn' },
  VERIFYING: { label: 'Verificando', tone: 'warn' },
  ACTIVE: { label: 'Ativo', tone: 'ok' },
  FAILED: { label: 'Falhou', tone: 'danger' },
  SUSPENDED: { label: 'Suspenso', tone: 'danger' },
};

const USER: Record<string, Label> = {
  INVITED: { label: 'Convidado', tone: 'warn' },
  ACTIVE: { label: 'Ativo', tone: 'ok' },
  BLOCKED: { label: 'Bloqueado', tone: 'danger' },
};

const SUBSCRIPTION: Record<string, Label> = {
  TRIAL: { label: 'Teste', tone: 'warn' },
  ACTIVE: { label: 'Ativa', tone: 'ok' },
  SUSPENDED: { label: 'Suspensa', tone: 'danger' },
  CANCELED: { label: 'Cancelada', tone: 'neutral' },
};

export const ROLE_LABELS: Record<string, string> = {
  STORE_ADMIN: 'Administrador',
  STORE_OPERATOR: 'Operador',
  SUPER_ADMIN: 'Super Admin',
};

export const STATUS_LABELS = {
  tenant: TENANT,
  storefront: STOREFRONT,
  domain: DOMAIN,
  user: USER,
  subscription: SUBSCRIPTION,
};

export type StatusKind = keyof typeof STATUS_LABELS;

export function statusLabel(
  kind: StatusKind,
  value: string | null | undefined,
): Label {
  return (
    (value && STATUS_LABELS[kind][value]) || {
      label: value ?? '—',
      tone: 'neutral',
    }
  );
}

/** Descrição curta das ações de auditoria. */
export const AUDIT_ACTIONS: Record<string, string> = {
  'tenant.create': 'Loja criada',
  'tenant.update': 'Dados da loja alterados',
  'tenant.status.update': 'Status da loja alterado',
  'storefront.template.update': 'Template da vitrine alterado',
  'theme.update': 'Identidade visual alterada',
  'settings.update': 'Informações comerciais alteradas',
  'subscription.update': 'Assinatura alterada',
  'invite.create': 'Convite enviado',
  'invite.accept': 'Convite aceito',
  'invite.revoke': 'Convite revogado',
  'membership.remove': 'Membro removido',
  'user.status.update': 'Status de usuário alterado',
  'product.status.update': 'Status de produto alterado',
  'lead.status.update': 'Status de lead alterado',
};

export function auditLabel(action: string): string {
  return AUDIT_ACTIONS[action] ?? action;
}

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

const PRODUCT: Record<string, Label> = {
  DRAFT: { label: 'Rascunho', tone: 'neutral' },
  ACTIVE: { label: 'Ativo', tone: 'ok' },
  UNAVAILABLE: { label: 'Indisponível', tone: 'warn' },
  ARCHIVED: { label: 'Arquivado', tone: 'neutral' },
};

const LEAD: Record<string, Label> = {
  NEW: { label: 'Novo', tone: 'warn' },
  CONTACTED: { label: 'Contatado', tone: 'neutral' },
  NEGOTIATING: { label: 'Negociando', tone: 'warn' },
  CONVERTED: { label: 'Convertido', tone: 'ok' },
  LOST: { label: 'Perdido', tone: 'danger' },
};

export const CATEGORY_LABELS: Record<string, string> = {
  MOTORCYCLE: 'Moto',
  SCOOTER: 'Scooter',
  BICYCLE: 'Bicicleta',
  OTHER: 'Outro',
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
  product: PRODUCT,
  lead: LEAD,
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
  'product.create': 'Produto cadastrado',
  'product.update': 'Produto editado',
  'product.status.update': 'Status de produto alterado',
  'product.image.add': 'Foto de produto adicionada',
  'product.image.reorder': 'Fotos de produto reordenadas',
  'product.image.remove': 'Foto de produto removida',
  'membership.role.update': 'Papel de membro alterado',
  'domain.add': 'Domínio cadastrado',
  'domain.verify.success': 'Domínio verificado',
  'domain.verify.failure': 'Verificação de domínio falhou',
  'domain.primary.update': 'Domínio principal alterado',
  'domain.remove': 'Domínio removido',
  'storefront.publish': 'Vitrine publicada',
  'storefront.unpublish': 'Vitrine despublicada',
  'lead.status.update': 'Status de lead alterado',
  'lead.delete': 'Lead apagado',
  'product.customization.update': 'Personalização do veículo alterada',
  'product.maintenance_plan.update': 'Plano de revisões alterado',
  'customer.create': 'Cliente cadastrado',
  'customer.update': 'Cliente editado',
  'sale.create': 'Venda registrada',
  'sale.update': 'Venda editada',
  'sale.delete': 'Venda apagada',
  'warranty.claim.create': 'Garantia acionada',
  'warranty.claim.update': 'Acionamento de garantia atualizado',
  'maintenance.update': 'Revisão atualizada',
  'maintenance.service_order.create': 'OS aberta a partir de revisão',
  'service_order.create': 'Ordem de serviço aberta',
  'service_order.update': 'Ordem de serviço editada',
  'service_order.items.update': 'Itens da OS alterados',
  'service_order.status.update': 'Status da OS alterado',
};

export function auditLabel(action: string): string {
  return AUDIT_ACTIONS[action] ?? action;
}

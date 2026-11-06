import type {
  MaintenanceStatus,
  ServiceOrderStatus,
  ServiceOrderType,
  WarrantyClaimStatus,
  WarrantyKind,
} from '@manager-showcase/shared/contracts';

/** Rótulos e tons (classe CSS) do pós-venda. */
export const ORDER_STATUS: Record<
  ServiceOrderStatus,
  { label: string; tone: string }
> = {
  OPEN: { label: 'Aberta', tone: 't-info' },
  IN_PROGRESS: { label: 'Em andamento', tone: 't-warn' },
  WAITING_PARTS: { label: 'Aguardando peças', tone: 't-warn' },
  READY: { label: 'Pronta', tone: 't-ok' },
  DELIVERED: { label: 'Entregue', tone: 't-muted' },
  CANCELED: { label: 'Cancelada', tone: 't-muted' },
};

/** Próximos passos possíveis de uma OS. */
export const ORDER_NEXT: Record<ServiceOrderStatus, ServiceOrderStatus[]> = {
  OPEN: ['IN_PROGRESS', 'WAITING_PARTS', 'READY', 'CANCELED'],
  IN_PROGRESS: ['WAITING_PARTS', 'READY', 'CANCELED'],
  WAITING_PARTS: ['IN_PROGRESS', 'READY', 'CANCELED'],
  READY: ['DELIVERED', 'IN_PROGRESS'],
  DELIVERED: [],
  CANCELED: [],
};

export const ORDER_TYPE: Record<ServiceOrderType, string> = {
  MAINTENANCE: 'Revisão',
  WARRANTY: 'Garantia',
  REPAIR: 'Reparo',
};

export const MAINTENANCE_STATUS: Record<
  MaintenanceStatus,
  { label: string; tone: string }
> = {
  PENDING: { label: 'Prevista', tone: 't-info' },
  REQUESTED: { label: 'Pedida pelo cliente', tone: 't-warn' },
  SCHEDULED: { label: 'Agendada', tone: 't-ok' },
  DONE: { label: 'Feita', tone: 't-muted' },
  MISSED: { label: 'Não realizada', tone: 't-bad' },
};

export const WARRANTY_KIND: Record<WarrantyKind, string> = {
  VEHICLE: 'Veículo',
  BATTERY: 'Bateria',
  EXTENDED: 'Estendida',
};

export const CLAIM_STATUS: Record<
  WarrantyClaimStatus,
  { label: string; tone: string }
> = {
  OPEN: { label: 'Em análise', tone: 't-warn' },
  APPROVED: { label: 'Aprovado', tone: 't-info' },
  DENIED: { label: 'Negado', tone: 't-bad' },
  DONE: { label: 'Concluído', tone: 't-ok' },
};

const BRL = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
});
const DATE = new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC' });

export const money = (value: string | number | null | undefined) =>
  value === null || value === undefined ? '—' : BRL.format(Number(value));

/** Datas só-dia (garantia, revisão): gravadas em UTC. */
export const day = (value: string | null | undefined) =>
  value ? DATE.format(new Date(value)) : '—';

/** 52998224725 → 529.982.247-25 */
export const cpf = (value: string) =>
  value.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, '$1.$2.$3-$4');

/** 42999991234 → (42) 99999-1234 */
export const phone = (value: string | null) => {
  if (!value) return null;
  const local = value.length > 11 ? value.slice(-11) : value;
  return local.replace(/^(\d{2})(\d{4,5})(\d{4})$/, '($1) $2-$3');
};

/** Link do WhatsApp com DDI 55 para números brasileiros. */
export const whatsapp = (value: string | null, text: string) => {
  if (!value) return null;
  const digits = value.length <= 11 ? `55${value}` : value;
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
};

/** Dias até a data (negativo = atrasada). */
export const daysUntil = (value: string | null) => {
  if (!value) return null;
  const today = new Date();
  const start = Date.UTC(
    today.getFullYear(),
    today.getMonth(),
    today.getDate(),
  );
  return Math.round((new Date(value).getTime() - start) / 86_400_000);
};

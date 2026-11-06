/**
 * O que nasce junto com uma venda: garantias e a agenda de revisões. Funções
 * puras (datas em UTC, só a parte do dia), testadas em sale-plan.spec.ts.
 */
import type { ConfigurationSnapshot } from '@manager-showcase/shared/contracts';
import type { WarrantyKind } from '../../generated/prisma/enums';

/** Meia-noite UTC do dia (colunas @db.Date). */
export function dayOf(date: Date): Date {
  return new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()),
  );
}

/** Soma meses sem estourar o mês: 31/01 + 1 mês = 28 ou 29/02. */
export function addMonths(date: Date, months: number): Date {
  const day = date.getUTCDate();
  const target = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + months, 1),
  );
  const lastDay = new Date(
    Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0),
  ).getUTCDate();
  target.setUTCDate(Math.min(day, lastDay));
  return target;
}

export interface PlannedWarranty {
  kind: WarrantyKind;
  startsAt: Date;
  endsAt: Date;
  description: string;
}

/**
 * Garantia do veículo e da bateria a partir da venda, mais a estendida
 * comprada no configurador, que começa quando a do veículo termina.
 */
export function planWarranties(input: {
  soldAt: Date;
  vehicleMonths?: number | null;
  batteryMonths?: number | null;
  configuration?: ConfigurationSnapshot | null;
}): PlannedWarranty[] {
  const start = dayOf(input.soldAt);
  const result: PlannedWarranty[] = [];
  let vehicleEnd = start;
  if (input.vehicleMonths) {
    vehicleEnd = addMonths(start, input.vehicleMonths);
    result.push({
      kind: 'VEHICLE',
      startsAt: start,
      endsAt: vehicleEnd,
      description: `Garantia do veículo (${input.vehicleMonths} meses)`,
    });
  }
  if (input.batteryMonths) {
    result.push({
      kind: 'BATTERY',
      startsAt: start,
      endsAt: addMonths(start, input.batteryMonths),
      description: `Garantia da bateria (${input.batteryMonths} meses)`,
    });
  }
  let extendedStart = vehicleEnd;
  for (const item of input.configuration?.items ?? []) {
    if (item.serviceType !== 'EXTENDED_WARRANTY' || !item.months) continue;
    const endsAt = addMonths(extendedStart, item.months);
    result.push({
      kind: 'EXTENDED',
      startsAt: extendedStart,
      endsAt,
      description: item.name,
    });
    extendedStart = endsAt;
  }
  return result;
}

export interface PlanItem {
  title: string;
  km: number | null;
  months: number | null;
  checklist: unknown;
  estimatedPrice: { toString(): string } | null;
}

export interface PlannedMaintenance {
  title: string;
  dueAt: Date | null;
  dueKm: number | null;
  checklist: string[];
  estimatedPrice: string | null;
}

/** Revisões da moto, a partir do plano de manutenção do modelo. */
export function planMaintenance(
  soldAt: Date,
  items: readonly PlanItem[],
): PlannedMaintenance[] {
  const start = dayOf(soldAt);
  return items.map((item) => ({
    title: item.title,
    dueAt: item.months ? addMonths(start, item.months) : null,
    dueKm: item.km,
    checklist: Array.isArray(item.checklist)
      ? item.checklist.filter((c): c is string => typeof c === 'string')
      : [],
    estimatedPrice: item.estimatedPrice?.toString() ?? null,
  }));
}

/** Validação de CPF (dígitos verificadores). */
export function isValidCpf(value: string): boolean {
  const cpf = value.replace(/\D/g, '');
  if (!/^\d{11}$/.test(cpf) || /^(\d)\1{10}$/.test(cpf)) return false;
  const digit = (length: number) => {
    let sum = 0;
    for (let i = 0; i < length; i++) sum += Number(cpf[i]) * (length + 1 - i);
    const rest = (sum * 10) % 11;
    return rest === 10 ? 0 : rest;
  };
  return digit(9) === Number(cpf[9]) && digit(10) === Number(cpf[10]);
}

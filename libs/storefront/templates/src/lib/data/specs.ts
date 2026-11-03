import type { ProductSpecView } from '@manager-showcase/shared/contracts';
import type { SpecValues } from '@manager-showcase/shared/vehicle';

/** Junta colunas e `details` da API numa ficha pelas chaves do catálogo. */
export function specValuesFromView(spec: ProductSpecView | null): SpecValues {
  if (!spec) return {};
  const number = (value: string | number | null) =>
    value === null ? undefined : Number(value);
  const values: SpecValues = {
    ...spec.details,
    batteryKwh: number(spec.batteryKwh),
    rangeKm: number(spec.rangeKm),
    topSpeedKmh: number(spec.topSpeedKmh),
    motorPowerW: number(spec.motorPowerW),
    chargingTimeHours: number(spec.chargingTimeHours),
    weightKg: number(spec.weightKg),
  };
  return Object.fromEntries(
    Object.entries(values).filter(([, v]) => v !== undefined),
  ) as SpecValues;
}

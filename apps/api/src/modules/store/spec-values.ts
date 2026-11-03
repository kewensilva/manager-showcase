import type { SpecValues } from '@manager-showcase/shared/vehicle';
import type { ProductSpecification } from '../../generated/prisma/client';

/** Junta colunas próprias e `details` numa ficha única, como no catálogo. */
export function specValuesOf(
  spec: Pick<
    ProductSpecification,
    | 'batteryKwh'
    | 'rangeKm'
    | 'topSpeedKmh'
    | 'motorPowerW'
    | 'chargingTimeHours'
    | 'weightKg'
    | 'details'
  >,
): SpecValues {
  const details =
    spec.details &&
    typeof spec.details === 'object' &&
    !Array.isArray(spec.details)
      ? (spec.details as SpecValues)
      : {};
  const columns: SpecValues = {
    batteryKwh: spec.batteryKwh?.toNumber(),
    rangeKm: spec.rangeKm ?? undefined,
    topSpeedKmh: spec.topSpeedKmh ?? undefined,
    motorPowerW: spec.motorPowerW ?? undefined,
    chargingTimeHours: spec.chargingTimeHours?.toNumber(),
    weightKg: spec.weightKg?.toNumber(),
  };
  return Object.fromEntries(
    Object.entries({ ...details, ...columns }).filter(
      ([, value]) => value !== undefined && value !== null,
    ),
  ) as SpecValues;
}

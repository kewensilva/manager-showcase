import { RegulatoryClass } from '@manager-showcase/shared/contracts';
import type { SpecValues } from './spec-fields';

/**
 * Enquadramento do veículo na Resolução CONTRAN nº 996/2023 (em vigor desde
 * 3/7/2023), a partir da ficha técnica informada pela loja.
 *
 * Limites (art. 2º):
 * - autopropelido (II): motor até 1000 W (monociclo autoequilibrado: 4000 W,
 *   § 2º), velocidade de fabricação até 32 km/h, largura até 70 cm e
 *   distância entre eixos até 130 cm;
 * - bicicleta elétrica (III): motor auxiliar até 1000 W, só com pedal
 *   assistido, sem acelerador, propulsão até 32 km/h;
 * - ciclomotor (IV): 2 ou 3 rodas, motor elétrico até 4 kW e velocidade de
 *   fabricação até 50 km/h;
 * - acima disso: motocicleta, motoneta ou triciclo (§§ 6º e 7º).
 */
export const LIMITS = {
  selfPropelled: {
    powerW: 1000,
    selfBalancingUnicyclePowerW: 4000,
    speedKmh: 32,
    widthCm: 70,
    wheelbaseCm: 130,
  },
  ebike: { powerW: 1000, speedKmh: 32 },
  moped: { powerW: 4000, speedKmh: 50 },
} as const;

export type Classification =
  | { class: RegulatoryClass; reasons: string[] }
  | { class: null; missing: (keyof SpecValues)[] };

type Inputs = Pick<
  SpecValues,
  | 'motorPowerW'
  | 'topSpeedKmh'
  | 'widthCm'
  | 'wheelbaseCm'
  | 'wheels'
  | 'pedalAssist'
  | 'hasThrottle'
  | 'selfBalancing'
>;

const num = (v: unknown) => (typeof v === 'number' ? v : undefined);
const bool = (v: unknown) => (typeof v === 'boolean' ? v : undefined);

export function classifyVehicle(spec: Inputs): Classification {
  const power = num(spec.motorPowerW);
  const speed = num(spec.topSpeedKmh);
  const width = num(spec.widthCm);
  const wheelbase = num(spec.wheelbaseCm);
  const wheels = num(spec.wheels);
  const pedalAssist = bool(spec.pedalAssist);
  const throttle = bool(spec.hasThrottle);

  const missing: (keyof SpecValues)[] = [];
  if (power === undefined) missing.push('motorPowerW');
  if (speed === undefined) missing.push('topSpeedKmh');
  if (power === undefined || speed === undefined) {
    return { class: null, missing };
  }

  const ebike = LIMITS.ebike;
  if (
    pedalAssist === true &&
    throttle === false &&
    (wheels === undefined || wheels === 2) &&
    power <= ebike.powerW &&
    speed <= ebike.speedKmh
  ) {
    return {
      class: RegulatoryClass.EBIKE,
      reasons: [
        'Pedal assistido e sem acelerador',
        `Motor de até ${ebike.powerW} W e assistência até ${ebike.speedKmh} km/h`,
      ],
    };
  }

  const ema = LIMITS.selfPropelled;
  const powerLimit =
    wheels === 1 && spec.selfBalancing === true
      ? ema.selfBalancingUnicyclePowerW
      : ema.powerW;
  if (power <= powerLimit && speed <= ema.speedKmh) {
    if (pedalAssist === true && throttle === undefined) {
      // Pode ser bicicleta elétrica: falta saber se tem acelerador.
      missing.push('hasThrottle');
    }
    if (width === undefined) missing.push('widthCm');
    if (wheelbase === undefined) missing.push('wheelbaseCm');
    if (width === undefined || wheelbase === undefined || missing.length) {
      return { class: null, missing };
    }
    if (width <= ema.widthCm && wheelbase <= ema.wheelbaseCm) {
      return {
        class: RegulatoryClass.SELF_PROPELLED,
        reasons: [
          `Motor de até ${powerLimit} W e velocidade de até ${ema.speedKmh} km/h`,
          `Até ${ema.widthCm} cm de largura e ${ema.wheelbaseCm} cm entre eixos`,
        ],
      };
    }
  }

  const moped = LIMITS.moped;
  if (
    power <= moped.powerW &&
    speed <= moped.speedKmh &&
    (wheels === undefined || wheels === 2 || wheels === 3)
  ) {
    return {
      class: RegulatoryClass.MOPED,
      reasons: [
        `Motor de até ${moped.powerW / 1000} kW e velocidade de até ${moped.speedKmh} km/h`,
        'Acima dos limites de autopropelido e bicicleta elétrica',
      ],
    };
  }

  return {
    class: RegulatoryClass.MOTORCYCLE,
    reasons: [
      `Acima dos limites de ciclomotor (${moped.powerW / 1000} kW ou ${moped.speedKmh} km/h)`,
    ],
  };
}

export interface RegulatoryRequirement {
  label: string;
  value: string;
  /** Base legal, ex.: "Res. 996, art. 12". */
  source: string;
}

export interface RegulatoryInfo {
  label: string;
  /** Resumo curto, para selos nos cards ("Sem CNH"). */
  badge: string;
  needsLicense: boolean;
  summary: string;
  requirements: RegulatoryRequirement[];
}

/** O que cada enquadramento exige do condutor (texto exibido na vitrine). */
export const REGULATORY_INFO: Record<RegulatoryClass, RegulatoryInfo> = {
  EBIKE: {
    label: 'Bicicleta elétrica',
    badge: 'Sem CNH',
    needsLicense: false,
    summary:
      'Equiparada à bicicleta: dispensa habilitação, placa e licenciamento.',
    requirements: [
      {
        label: 'Habilitação',
        value: 'Não exigida',
        source: 'Res. 996, art. 2º, § 1º',
      },
      {
        label: 'Placa e licenciamento',
        value: 'Não exigidos',
        source: 'Res. 996, art. 12',
      },
      {
        label: 'Equipamentos obrigatórios',
        value:
          'Indicador ou limitador de velocidade, campainha, sinalização noturna (dianteira, traseira, lateral e nos pedais), retrovisor esquerdo e pneus em bom estado',
        source: 'Res. 996, art. 4º',
      },
      {
        label: 'Onde circular',
        value:
          'Ciclovias, ciclofaixas e ciclorrotas, na velocidade definida pelo órgão de trânsito local',
        source: 'Res. 996, art. 7º',
      },
    ],
  },
  SELF_PROPELLED: {
    label: 'Autopropelido',
    badge: 'Sem CNH',
    needsLicense: false,
    summary:
      'Equipamento de mobilidade individual: dispensa habilitação, placa e licenciamento.',
    requirements: [
      {
        label: 'Habilitação',
        value: 'Não exigida',
        source: 'Res. 996, art. 11',
      },
      {
        label: 'Placa e licenciamento',
        value: 'Não exigidos',
        source: 'Res. 996, art. 12',
      },
      {
        label: 'Equipamentos obrigatórios',
        value:
          'Indicador ou limitador de velocidade, campainha e sinalização noturna dianteira, traseira e lateral',
        source: 'Res. 996, art. 3º',
      },
      {
        label: 'Onde circular',
        value:
          'Onde o órgão local autorizar: áreas de pedestres a até 6 km/h, ciclovias e ciclofaixas, e vias com limite de até 40 km/h',
        source: 'Res. 996, art. 9º',
      },
    ],
  },
  MOPED: {
    label: 'Ciclomotor',
    badge: 'Exige ACC ou CNH A',
    needsLicense: true,
    summary:
      'Precisa de habilitação, registro e placa, como os ciclomotores a combustão.',
    requirements: [
      {
        label: 'Habilitação',
        value: 'ACC ou CNH categoria A',
        source: 'CTB, art. 141',
      },
      {
        label: 'Placa e licenciamento',
        value: 'Registro, licenciamento e emplacamento obrigatórios',
        source: 'Res. 996, arts. 13 e 14',
      },
      {
        label: 'Capacete',
        value: 'Obrigatório para condutor e passageiro',
        source: 'CTB, art. 244',
      },
      {
        label: 'Onde circular',
        value:
          'Vias públicas; proibido em calçadas, ciclovias e ciclofaixas, e em vias de trânsito rápido ou rodovias sem acostamento ou faixa própria',
        source: 'Res. 996, art. 19',
      },
    ],
  },
  MOTORCYCLE: {
    label: 'Motocicleta ou motoneta',
    badge: 'Exige CNH A',
    needsLicense: true,
    summary:
      'Acima dos limites de ciclomotor: segue as regras de motocicletas e motonetas.',
    requirements: [
      {
        label: 'Habilitação',
        value: 'CNH categoria A',
        source: 'CTB, art. 143',
      },
      {
        label: 'Placa e licenciamento',
        value: 'Registro, licenciamento e emplacamento obrigatórios',
        source: 'CTB, art. 120',
      },
      {
        label: 'Capacete',
        value: 'Obrigatório para condutor e passageiro',
        source: 'CTB, art. 244',
      },
      {
        label: 'Enquadramento',
        value: 'Acima de 4 kW ou de 50 km/h',
        source: 'Res. 996, art. 2º, § 7º',
      },
    ],
  },
};

export const REGULATORY_DISCLAIMER =
  'Enquadramento calculado a partir da ficha técnica informada pela loja, conforme a Resolução CONTRAN nº 996/2023. Regras de circulação podem variar por município.';

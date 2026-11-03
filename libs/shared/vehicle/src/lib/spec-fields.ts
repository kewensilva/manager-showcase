/**
 * Catálogo da ficha técnica. É a fonte única dos campos: o painel do lojista
 * monta o formulário a partir dele, a API valida com ele e a vitrine exibe a
 * ficha e o comparador na mesma ordem e com as mesmas unidades.
 */

export const SPEC_GROUPS = [
  { key: 'battery', label: 'Bateria e recarga' },
  { key: 'performance', label: 'Motor e desempenho' },
  { key: 'chassis', label: 'Rodas, freios e suspensão' },
  { key: 'dimensions', label: 'Dimensões e capacidade' },
  { key: 'legal', label: 'Uso e legislação' },
  { key: 'comfort', label: 'Tecnologia e conforto' },
  { key: 'warranty', label: 'Garantia' },
] as const;

export type SpecGroupKey = (typeof SPEC_GROUPS)[number]['key'];

interface BaseField {
  key: string;
  label: string;
  group: SpecGroupKey;
  /** Texto de ajuda no painel do lojista. */
  hint?: string;
}

export interface NumberField extends BaseField {
  kind: 'number';
  unit: string;
  min: number;
  max: number;
  /** Casas decimais aceitas (0 = inteiro). */
  decimals: number;
  /** Qual valor é melhor no comparador; sem isso, nada é destacado. */
  better?: 'higher' | 'lower';
}

export interface BooleanField extends BaseField {
  kind: 'boolean';
}

export interface TextField extends BaseField {
  kind: 'text';
  maxLength: number;
  /** Sugestões; o lojista pode digitar outro valor. */
  suggestions?: readonly string[];
}

export type SpecField = NumberField | BooleanField | TextField;

const BRAKES = [
  'Disco hidráulico',
  'Disco mecânico',
  'Tambor',
  'V-brake',
] as const;

/**
 * Campos com `column: true` são colunas próprias no banco (usadas em filtros
 * e ordenação); os demais ficam em `ProductSpecification.details`.
 */
const FIELDS = [
  // Bateria e recarga
  {
    key: 'rangeKm',
    label: 'Autonomia',
    group: 'battery',
    kind: 'number',
    unit: 'km',
    min: 0,
    max: 10000,
    decimals: 0,
    better: 'higher',
    hint: 'Autonomia informada pelo fabricante.',
  },
  {
    key: 'batteryKwh',
    label: 'Capacidade da bateria',
    group: 'battery',
    kind: 'number',
    unit: 'kWh',
    min: 0,
    max: 9999,
    decimals: 2,
    better: 'higher',
  },
  {
    key: 'batteryVoltageV',
    label: 'Tensão da bateria',
    group: 'battery',
    kind: 'number',
    unit: 'V',
    min: 0,
    max: 2000,
    decimals: 0,
  },
  {
    key: 'batteryAh',
    label: 'Carga da bateria',
    group: 'battery',
    kind: 'number',
    unit: 'Ah',
    min: 0,
    max: 2000,
    decimals: 1,
    better: 'higher',
  },
  {
    key: 'batteryChemistry',
    label: 'Tipo de bateria',
    group: 'battery',
    kind: 'text',
    maxLength: 60,
    suggestions: [
      'Lítio (Li-ion)',
      'Lítio ferro-fosfato (LiFePO4)',
      'Grafeno',
      'Chumbo-ácido',
    ],
  },
  {
    key: 'batteryCount',
    label: 'Quantidade de baterias',
    group: 'battery',
    kind: 'number',
    unit: '',
    min: 0,
    max: 10,
    decimals: 0,
  },
  {
    key: 'batteryRemovable',
    label: 'Bateria removível',
    group: 'battery',
    kind: 'boolean',
    hint: 'Pode ser retirada para carregar em casa ou no trabalho.',
  },
  {
    key: 'chargingTimeHours',
    label: 'Tempo de recarga',
    group: 'battery',
    kind: 'number',
    unit: 'h',
    min: 0,
    max: 999,
    decimals: 1,
    better: 'lower',
    hint: 'De 0 a 100% no carregador que acompanha o veículo.',
  },
  {
    key: 'chargerInfo',
    label: 'Carregador',
    group: 'battery',
    kind: 'text',
    maxLength: 80,
    hint: 'Ex.: bivolt, 60 V 4 A, tomada comum.',
  },
  {
    key: 'batteryLifeCycles',
    label: 'Vida útil da bateria',
    group: 'battery',
    kind: 'number',
    unit: 'ciclos',
    min: 0,
    max: 100000,
    decimals: 0,
    better: 'higher',
  },

  // Motor e desempenho
  {
    key: 'motorPowerW',
    label: 'Potência nominal',
    group: 'performance',
    kind: 'number',
    unit: 'W',
    min: 0,
    max: 1000000,
    decimals: 0,
    better: 'higher',
    hint: 'Potência contínua do motor (é a que vale para a Resolução 996).',
  },
  {
    key: 'motorPeakPowerW',
    label: 'Potência de pico',
    group: 'performance',
    kind: 'number',
    unit: 'W',
    min: 0,
    max: 1000000,
    decimals: 0,
    better: 'higher',
  },
  {
    key: 'topSpeedKmh',
    label: 'Velocidade máxima',
    group: 'performance',
    kind: 'number',
    unit: 'km/h',
    min: 0,
    max: 1000,
    decimals: 0,
    better: 'higher',
    hint: 'Velocidade máxima de fabricação.',
  },
  {
    key: 'torqueNm',
    label: 'Torque',
    group: 'performance',
    kind: 'number',
    unit: 'N·m',
    min: 0,
    max: 10000,
    decimals: 0,
    better: 'higher',
  },
  {
    key: 'motorType',
    label: 'Tipo de motor',
    group: 'performance',
    kind: 'text',
    maxLength: 60,
    suggestions: [
      'Cubo traseiro',
      'Cubo dianteiro',
      'Central',
      'Lateral (corrente ou correia)',
    ],
  },
  {
    key: 'maxGradePercent',
    label: 'Subida máxima',
    group: 'performance',
    kind: 'number',
    unit: '%',
    min: 0,
    max: 100,
    decimals: 0,
    better: 'higher',
    hint: 'Inclinação máxima que o veículo vence.',
  },
  {
    key: 'ridingModes',
    label: 'Modos de condução',
    group: 'performance',
    kind: 'text',
    maxLength: 80,
    hint: 'Ex.: Eco, Normal, Sport.',
  },

  // Rodas, freios e suspensão
  {
    key: 'wheelSizeIn',
    label: 'Aro',
    group: 'chassis',
    kind: 'number',
    unit: 'pol',
    min: 0,
    max: 30,
    decimals: 1,
  },
  {
    key: 'tires',
    label: 'Pneus',
    group: 'chassis',
    kind: 'text',
    maxLength: 80,
    hint: 'Ex.: sem câmara, 3.00-10.',
  },
  {
    key: 'frontBrake',
    label: 'Freio dianteiro',
    group: 'chassis',
    kind: 'text',
    maxLength: 60,
    suggestions: BRAKES,
  },
  {
    key: 'rearBrake',
    label: 'Freio traseiro',
    group: 'chassis',
    kind: 'text',
    maxLength: 60,
    suggestions: BRAKES,
  },
  {
    key: 'brakeAssist',
    label: 'Sistema de frenagem',
    group: 'chassis',
    kind: 'text',
    maxLength: 40,
    suggestions: ['CBS (frenagem combinada)', 'ABS', 'Regenerativo'],
  },
  {
    key: 'frontSuspension',
    label: 'Suspensão dianteira',
    group: 'chassis',
    kind: 'text',
    maxLength: 80,
  },
  {
    key: 'rearSuspension',
    label: 'Suspensão traseira',
    group: 'chassis',
    kind: 'text',
    maxLength: 80,
  },
  {
    key: 'frameMaterial',
    label: 'Quadro',
    group: 'chassis',
    kind: 'text',
    maxLength: 60,
    suggestions: ['Aço', 'Alumínio', 'Fibra de carbono'],
  },

  // Dimensões e capacidade
  {
    key: 'weightKg',
    label: 'Peso',
    group: 'dimensions',
    kind: 'number',
    unit: 'kg',
    min: 0,
    max: 99999,
    decimals: 1,
    better: 'lower',
  },
  {
    key: 'maxLoadKg',
    label: 'Carga máxima',
    group: 'dimensions',
    kind: 'number',
    unit: 'kg',
    min: 0,
    max: 99999,
    decimals: 0,
    better: 'higher',
    hint: 'Peso máximo suportado, incluindo o condutor.',
  },
  {
    key: 'seats',
    label: 'Lugares',
    group: 'dimensions',
    kind: 'number',
    unit: '',
    min: 0,
    max: 10,
    decimals: 0,
  },
  {
    key: 'lengthCm',
    label: 'Comprimento',
    group: 'dimensions',
    kind: 'number',
    unit: 'cm',
    min: 0,
    max: 2000,
    decimals: 0,
  },
  {
    key: 'widthCm',
    label: 'Largura',
    group: 'dimensions',
    kind: 'number',
    unit: 'cm',
    min: 0,
    max: 1000,
    decimals: 0,
    hint: 'Usada no enquadramento da Resolução 996 (autopropelido: até 70 cm).',
  },
  {
    key: 'heightCm',
    label: 'Altura',
    group: 'dimensions',
    kind: 'number',
    unit: 'cm',
    min: 0,
    max: 1000,
    decimals: 0,
  },
  {
    key: 'wheelbaseCm',
    label: 'Distância entre eixos',
    group: 'dimensions',
    kind: 'number',
    unit: 'cm',
    min: 0,
    max: 1000,
    decimals: 0,
    hint: 'Usada no enquadramento da Resolução 996 (autopropelido: até 130 cm).',
  },
  {
    key: 'seatHeightCm',
    label: 'Altura do banco',
    group: 'dimensions',
    kind: 'number',
    unit: 'cm',
    min: 0,
    max: 300,
    decimals: 0,
  },
  {
    key: 'storageLiters',
    label: 'Porta-objetos',
    group: 'dimensions',
    kind: 'number',
    unit: 'L',
    min: 0,
    max: 500,
    decimals: 0,
    better: 'higher',
  },

  // Uso e legislação (entradas do enquadramento na Resolução 996)
  {
    key: 'wheels',
    label: 'Número de rodas',
    group: 'legal',
    kind: 'number',
    unit: '',
    min: 1,
    max: 4,
    decimals: 0,
  },
  {
    key: 'pedalAssist',
    label: 'Pedal assistido',
    group: 'legal',
    kind: 'boolean',
    hint: 'O motor só funciona enquanto o condutor pedala.',
  },
  {
    key: 'hasThrottle',
    label: 'Acelerador',
    group: 'legal',
    kind: 'boolean',
    hint: 'Manopla ou gatilho que aciona o motor sem pedalar.',
  },
  {
    key: 'selfBalancing',
    label: 'Autoequilíbrio',
    group: 'legal',
    kind: 'boolean',
    hint: 'Ex.: monociclos e hoverboards.',
  },
  {
    key: 'speedIndicator',
    label: 'Velocímetro ou limitador de velocidade',
    group: 'legal',
    kind: 'boolean',
  },
  {
    key: 'bell',
    label: 'Campainha ou buzina',
    group: 'legal',
    kind: 'boolean',
  },
  {
    key: 'nightSignaling',
    label: 'Sinalização noturna',
    group: 'legal',
    kind: 'boolean',
    hint: 'Luzes ou refletores dianteiros, traseiros e laterais.',
  },
  {
    key: 'leftMirror',
    label: 'Retrovisor esquerdo',
    group: 'legal',
    kind: 'boolean',
  },

  // Tecnologia e conforto
  {
    key: 'display',
    label: 'Painel',
    group: 'comfort',
    kind: 'text',
    maxLength: 80,
    hint: 'Ex.: digital LCD colorido.',
  },
  {
    key: 'connectivity',
    label: 'Conectividade',
    group: 'comfort',
    kind: 'text',
    maxLength: 80,
    hint: 'Ex.: app com GPS, Bluetooth.',
  },
  {
    key: 'lighting',
    label: 'Iluminação',
    group: 'comfort',
    kind: 'text',
    maxLength: 80,
    hint: 'Ex.: farol e lanterna em LED.',
  },
  {
    key: 'waterResistance',
    label: 'Resistência à água',
    group: 'comfort',
    kind: 'text',
    maxLength: 40,
    hint: 'Ex.: IP65.',
  },
  { key: 'alarm', label: 'Alarme', group: 'comfort', kind: 'boolean' },
  {
    key: 'reverseGear',
    label: 'Marcha à ré',
    group: 'comfort',
    kind: 'boolean',
  },
  {
    key: 'usbCharger',
    label: 'Carregador USB',
    group: 'comfort',
    kind: 'boolean',
  },
  { key: 'foldable', label: 'Dobrável', group: 'comfort', kind: 'boolean' },

  // Garantia
  {
    key: 'warrantyMonths',
    label: 'Garantia do veículo',
    group: 'warranty',
    kind: 'number',
    unit: 'meses',
    min: 0,
    max: 240,
    decimals: 0,
    better: 'higher',
  },
  {
    key: 'batteryWarrantyMonths',
    label: 'Garantia da bateria',
    group: 'warranty',
    kind: 'number',
    unit: 'meses',
    min: 0,
    max: 240,
    decimals: 0,
    better: 'higher',
  },
] as const satisfies readonly SpecField[];

export type SpecKey = (typeof FIELDS)[number]['key'];

/** Campos na ordem de exibição, com o tipo geral (para uso em templates). */
export const SPEC_FIELDS: readonly (SpecField & { key: SpecKey })[] = FIELDS;

/** Colunas próprias de ProductSpecification; o resto vai em `details`. */
export const SPEC_COLUMNS = [
  'batteryKwh',
  'rangeKm',
  'topSpeedKmh',
  'motorPowerW',
  'chargingTimeHours',
  'weightKg',
] as const satisfies readonly SpecKey[];

export type SpecColumn = (typeof SPEC_COLUMNS)[number];

/** Valores da ficha técnica, por chave do catálogo (ausente = não informado). */
export type SpecValues = Partial<Record<SpecKey, number | boolean | string>>;

const BY_KEY = new Map<string, SpecField>(
  SPEC_FIELDS.map((field) => [field.key, field]),
);

export function specField(key: string): SpecField | undefined {
  return BY_KEY.get(key);
}

export function isSpecColumn(key: string): key is SpecColumn {
  return (SPEC_COLUMNS as readonly string[]).includes(key);
}

/** Valor formatado para exibição, ex.: "120 km", "Sim", "1.000 W". */
export function formatSpecValue(
  field: SpecField,
  value: number | boolean | string | null | undefined,
): string {
  if (value === null || value === undefined || value === '') return '—';
  if (field.kind === 'boolean') return value ? 'Sim' : 'Não';
  if (field.kind === 'text') return String(value);
  const number = new Intl.NumberFormat('pt-BR', {
    maximumFractionDigits: field.decimals,
  }).format(Number(value));
  return field.unit ? `${number} ${field.unit}` : number;
}

function hasAtMostDecimals(value: number, decimals: number): boolean {
  const scaled = value * 10 ** decimals;
  // Tolerância para a imprecisão do ponto flutuante (ex.: 0.29 * 100).
  return Math.abs(scaled - Math.round(scaled)) < 1e-6;
}

/**
 * Confere os valores contra o catálogo. Retorna a lista de erros (vazia se
 * válido) — usada pela API antes de gravar.
 */
export function validateSpecValues(values: unknown): string[] {
  if (typeof values !== 'object' || values === null || Array.isArray(values)) {
    return ['a ficha técnica deve ser um objeto'];
  }
  const errors: string[] = [];
  for (const [key, value] of Object.entries(values)) {
    const field = BY_KEY.get(key);
    if (!field) {
      errors.push(`campo desconhecido: ${key}`);
      continue;
    }
    if (value === null) continue;
    if (field.kind === 'boolean') {
      if (typeof value !== 'boolean') errors.push(`${key} deve ser sim/não`);
    } else if (field.kind === 'text') {
      if (typeof value !== 'string') errors.push(`${key} deve ser texto`);
      else if (value.length > field.maxLength) {
        errors.push(`${key} deve ter até ${field.maxLength} caracteres`);
      }
    } else if (typeof value !== 'number' || !Number.isFinite(value)) {
      errors.push(`${key} deve ser um número`);
    } else if (value < field.min || value > field.max) {
      errors.push(`${key} deve estar entre ${field.min} e ${field.max}`);
    } else if (!hasAtMostDecimals(value, field.decimals)) {
      errors.push(`${key} aceita no máximo ${field.decimals} casas decimais`);
    }
  }
  return errors;
}

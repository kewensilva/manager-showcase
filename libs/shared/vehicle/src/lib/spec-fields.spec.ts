import {
  SPEC_COLUMNS,
  SPEC_FIELDS,
  SPEC_GROUPS,
  formatSpecValue,
  specField,
  validateSpecValues,
} from './spec-fields';

describe('catálogo da ficha técnica', () => {
  it('chaves únicas e todo campo num grupo existente', () => {
    const keys = SPEC_FIELDS.map((f) => f.key);
    expect(new Set(keys).size).toBe(keys.length);
    const groups = new Set<string>(SPEC_GROUPS.map((g) => g.key));
    for (const field of SPEC_FIELDS) expect(groups.has(field.group)).toBe(true);
    for (const column of SPEC_COLUMNS) expect(specField(column)).toBeDefined();
  });

  const field = (key: string) => {
    const found = specField(key);
    if (!found) throw new Error(key);
    return found;
  };

  it('formata valores para exibição', () => {
    expect(formatSpecValue(field('rangeKm'), 1200)).toBe('1.200 km');
    expect(formatSpecValue(field('batteryKwh'), 1.5)).toBe('1,5 kWh');
    expect(formatSpecValue(field('batteryRemovable'), true)).toBe('Sim');
    expect(formatSpecValue(field('seats'), 2)).toBe('2');
    expect(formatSpecValue(field('tires'), undefined)).toBe('—');
  });

  it('valida tipos, limites, casas decimais e campos desconhecidos', () => {
    expect(
      validateSpecValues({
        rangeKm: 80,
        batteryKwh: 0.29,
        batteryRemovable: true,
        tires: 'Sem câmara',
        torqueNm: null,
      }),
    ).toEqual([]);
    expect(validateSpecValues({ rangeKm: 80.5 })).toHaveLength(1);
    expect(validateSpecValues({ rangeKm: -1 })).toHaveLength(1);
    expect(validateSpecValues({ batteryRemovable: 'sim' })).toHaveLength(1);
    expect(validateSpecValues({ tires: 'x'.repeat(81) })).toHaveLength(1);
    expect(validateSpecValues({ hacker: 1 })).toEqual([
      'campo desconhecido: hacker',
    ]);
    expect(validateSpecValues([])).toHaveLength(1);
  });
});

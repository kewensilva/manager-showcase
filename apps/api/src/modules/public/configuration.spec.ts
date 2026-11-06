import {
  ConfigurationError,
  type ProductAddonView,
  buildConfiguration,
  fromCents,
  toCents,
} from '@manager-showcase/shared/contracts';

const product = { slug: 'volt-street', name: 'Volt Street', price: '12490.00' };
const colors = [
  {
    id: 'c1',
    name: 'Grafite',
    hex: '#333333',
    priceDelta: '0',
    isDefault: false,
  },
  {
    id: 'c2',
    name: 'Laranja',
    hex: '#F2780C',
    priceDelta: '350.5',
    isDefault: true,
  },
];
const addons: ProductAddonView[] = [
  {
    id: 'a1',
    kind: 'ACCESSORY',
    serviceType: null,
    name: 'Baú 30 L',
    description: null,
    price: '289.90',
    months: null,
  },
  {
    id: 's1',
    kind: 'SERVICE',
    serviceType: 'EXTENDED_WARRANTY',
    name: 'Garantia +12 meses',
    description: null,
    price: '590',
    months: 12,
  },
];

describe('configurador', () => {
  it('converte reais e centavos sem erro de ponto flutuante', () => {
    expect(toCents('289.9')).toBe(28990);
    expect(toCents('0.07')).toBe(7);
    expect(fromCents(1249050)).toBe('12490.50');
    expect(() => toCents('-1')).toThrow(ConfigurationError);
  });

  it('soma veículo, cor e itens', () => {
    const result = buildConfiguration(product, colors, addons, {
      colorId: 'c2',
      addonIds: ['s1', 'a1'],
    });
    expect(result.color?.name).toBe('Laranja');
    // Itens na ordem do catálogo, não na ordem enviada.
    expect(result.items.map((i) => i.id)).toEqual(['a1', 's1']);
    expect(result.extrasTotal).toBe('1230.40');
    expect(result.total).toBe('13720.40');
  });

  it('usa a cor padrão quando nenhuma foi escolhida', () => {
    const result = buildConfiguration(product, colors, addons, {
      addonIds: [],
    });
    expect(result.color?.id).toBe('c2');
  });

  it('deixa o total em aberto para veículo sob consulta', () => {
    const result = buildConfiguration({ ...product, price: null }, [], addons, {
      addonIds: ['a1'],
    });
    expect(result.total).toBeNull();
    expect(result.extrasTotal).toBe('289.90');
  });

  it('recusa cor ou item de outro veículo e itens repetidos', () => {
    expect(() =>
      buildConfiguration(product, colors, addons, {
        colorId: 'x',
        addonIds: [],
      }),
    ).toThrow('Cor não disponível');
    expect(() =>
      buildConfiguration(product, colors, addons, { addonIds: ['zz'] }),
    ).toThrow('Item não disponível');
    expect(() =>
      buildConfiguration(product, colors, addons, { addonIds: ['a1', 'a1'] }),
    ).toThrow('repetido');
  });
});

import type { ConfigurationSnapshot } from '@manager-showcase/shared/contracts';
import {
  addMonths,
  isValidCpf,
  planMaintenance,
  planWarranties,
} from './sale-plan';

const day = (iso: string) => new Date(`${iso}T00:00:00.000Z`);
const iso = (date: Date | null) => date?.toISOString().slice(0, 10) ?? null;

describe('plano da venda', () => {
  it('soma meses sem estourar o fim do mês', () => {
    expect(iso(addMonths(day('2026-01-31'), 1))).toBe('2026-02-28');
    expect(iso(addMonths(day('2028-01-31'), 1))).toBe('2028-02-29');
    expect(iso(addMonths(day('2026-11-06'), 12))).toBe('2027-11-06');
  });

  it('gera garantia do veículo, da bateria e a estendida depois da do veículo', () => {
    const configuration = {
      items: [
        {
          id: 's1',
          kind: 'SERVICE',
          serviceType: 'EXTENDED_WARRANTY',
          name: 'Garantia +12 meses',
          price: '590.00',
          months: 12,
        },
        {
          id: 'a1',
          kind: 'ACCESSORY',
          serviceType: null,
          name: 'Baú',
          price: '289.90',
          months: null,
        },
      ],
    } as unknown as ConfigurationSnapshot;
    const result = planWarranties({
      soldAt: new Date('2026-11-06T15:30:00-03:00'),
      vehicleMonths: 12,
      batteryMonths: 24,
      configuration,
    });
    expect(result.map((w) => [w.kind, iso(w.startsAt), iso(w.endsAt)])).toEqual(
      [
        ['VEHICLE', '2026-11-06', '2027-11-06'],
        ['BATTERY', '2026-11-06', '2028-11-06'],
        ['EXTENDED', '2027-11-06', '2028-11-06'],
      ],
    );
  });

  it('não cria garantia sem prazo na ficha técnica', () => {
    expect(planWarranties({ soldAt: day('2026-11-06') })).toEqual([]);
  });

  it('agenda revisões por tempo e deixa as só por km sem data', () => {
    const result = planMaintenance(day('2026-11-06'), [
      {
        title: 'Revisão 1.000 km',
        km: 1000,
        months: 3,
        checklist: ['Freios', 'Pneus', 42],
        estimatedPrice: null,
      },
      {
        title: 'Troca de pastilhas',
        km: 5000,
        months: null,
        checklist: [],
        estimatedPrice: { toString: () => '180.00' },
      },
    ]);
    expect(result[0]).toMatchObject({
      dueKm: 1000,
      checklist: ['Freios', 'Pneus'],
    });
    expect(iso(result[0].dueAt)).toBe('2027-02-06');
    expect(result[1]).toMatchObject({ dueAt: null, estimatedPrice: '180.00' });
  });

  it('valida CPF pelos dígitos verificadores', () => {
    expect(isValidCpf('529.982.247-25')).toBe(true);
    expect(isValidCpf('52998224724')).toBe(false);
    expect(isValidCpf('11111111111')).toBe(false);
  });
});

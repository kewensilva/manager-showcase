import { TenantStatus } from '../../generated/prisma/enums';
import { canTransition, slugify } from './tenant-rules';

describe('slugify', () => {
  it.each([
    ['Volt Motos', 'volt-motos'],
    ['  Elétrica São João!! ', 'eletrica-sao-joao'],
    ['A--B__C', 'a-b-c'],
    ['x'.repeat(80), 'x'.repeat(63)],
  ])('%s → %s', (input, expected) => {
    expect(slugify(input)).toBe(expected);
  });
});

describe('canTransition', () => {
  it('permite ativar, suspender e reativar', () => {
    expect(canTransition(TenantStatus.PENDING, TenantStatus.ACTIVE)).toBe(true);
    expect(canTransition(TenantStatus.ACTIVE, TenantStatus.SUSPENDED)).toBe(
      true,
    );
    expect(canTransition(TenantStatus.SUSPENDED, TenantStatus.ACTIVE)).toBe(
      true,
    );
  });

  it('cancelamento é final', () => {
    for (const to of Object.values(TenantStatus)) {
      expect(canTransition(TenantStatus.CANCELED, to)).toBe(false);
    }
  });

  it('não suspende loja pendente', () => {
    expect(canTransition(TenantStatus.PENDING, TenantStatus.SUSPENDED)).toBe(
      false,
    );
  });
});

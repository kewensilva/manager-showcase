import * as contracts from '@manager-showcase/shared/contracts';
import * as prismaEnums from '../generated/prisma/enums';

/**
 * Os frontends usam os enums de @manager-showcase/shared/contracts; a API usa
 * os gerados pelo Prisma. Este teste impede que os dois divirjam.
 */
describe('contrato de enums (Prisma x shared/contracts)', () => {
  const prismaEntries = Object.entries(prismaEnums).filter(
    ([, value]) => typeof value === 'object' && value !== null,
  );

  it('exporta os mesmos enums', () => {
    const contractNames = Object.entries(contracts)
      .filter(([, value]) => typeof value === 'object' && value !== null)
      .map(([name]) => name)
      .sort();
    const prismaNames = prismaEntries.map(([name]) => name).sort();
    expect(contractNames).toEqual(prismaNames);
  });

  it.each(prismaEntries)('%s tem os mesmos valores', (name, values) => {
    expect(contracts[name as keyof typeof contracts]).toEqual(values);
  });
});

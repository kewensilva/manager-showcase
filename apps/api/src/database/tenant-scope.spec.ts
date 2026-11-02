import { TenantScopeViolationError, scopeArgs } from './tenant-scope';

const A = 'tenant-a';
const B = 'tenant-b';

describe('scopeArgs', () => {
  it('não altera modelos globais', () => {
    const args = { where: { email: 'x@y.z' } };
    expect(scopeArgs('User', 'findUnique', args, A)).toBe(args);
  });

  it.each([
    'findUnique',
    'findFirst',
    'findMany',
    'count',
    'delete',
    'deleteMany',
  ])('%s recebe o tenant no where', (operation) => {
    expect(scopeArgs('Product', operation, { where: { id: 'p1' } }, A)).toEqual(
      { where: { id: 'p1', tenantId: A } },
    );
  });

  it('cria filtro quando não há where', () => {
    expect(scopeArgs('Lead', 'findMany', undefined, A)).toEqual({
      where: { tenantId: A },
    });
  });

  it('rejeita filtro explícito por outra loja', () => {
    expect(() =>
      scopeArgs('Product', 'findMany', { where: { tenantId: B } }, A),
    ).toThrow(TenantScopeViolationError);
  });

  it('força o tenant em create e createMany', () => {
    expect(scopeArgs('Lead', 'create', { data: { name: 'x' } }, A)).toEqual({
      data: { name: 'x', tenantId: A },
    });
    expect(
      scopeArgs(
        'Lead',
        'createMany',
        { data: [{ name: 'x' }, { name: 'y' }] },
        A,
      ),
    ).toEqual({
      data: [
        { name: 'x', tenantId: A },
        { name: 'y', tenantId: A },
      ],
    });
  });

  it('rejeita create para outra loja ou via relação', () => {
    expect(() =>
      scopeArgs('Lead', 'create', { data: { tenantId: B } }, A),
    ).toThrow(TenantScopeViolationError);
    expect(() =>
      scopeArgs(
        'Lead',
        'create',
        { data: { tenant: { connect: { id: B } } } },
        A,
      ),
    ).toThrow(TenantScopeViolationError);
  });

  it('update filtra pelo tenant e impede trocar de loja', () => {
    expect(
      scopeArgs(
        'Product',
        'update',
        { where: { id: 'p1' }, data: { status: 'ACTIVE' } },
        A,
      ),
    ).toEqual({
      where: { id: 'p1', tenantId: A },
      data: { status: 'ACTIVE' },
    });
    expect(() =>
      scopeArgs(
        'Product',
        'update',
        { where: { id: 'p1' }, data: { tenantId: B } },
        A,
      ),
    ).toThrow(TenantScopeViolationError);
  });

  it('upsert filtra, cria no tenant e impede troca', () => {
    expect(
      scopeArgs(
        'StoreSettings',
        'upsert',
        {
          where: { tenantId: A },
          create: { phone: '1' },
          update: { phone: '2' },
        },
        A,
      ),
    ).toEqual({
      where: { tenantId: A },
      create: { phone: '1', tenantId: A },
      update: { phone: '2' },
    });
  });

  it('Tenant usa o id como campo de escopo e não pode ser criado', () => {
    expect(scopeArgs('Tenant', 'findUnique', { where: { id: A } }, A)).toEqual({
      where: { id: A },
    });
    expect(() =>
      scopeArgs('Tenant', 'findUnique', { where: { id: B } }, A),
    ).toThrow(TenantScopeViolationError);
    expect(() =>
      scopeArgs('Tenant', 'create', { data: { slug: 'x' } }, A),
    ).toThrow(TenantScopeViolationError);
  });
});

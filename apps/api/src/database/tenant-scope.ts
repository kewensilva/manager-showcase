import { Prisma } from '../generated/prisma/client';

type Args = Record<string, unknown>;

/** Campo que identifica a loja em cada modelo com escopo. */
export const TENANT_FIELD: Partial<Record<Prisma.ModelName, string>> = {
  Tenant: 'id',
  Membership: 'tenantId',
  InviteToken: 'tenantId',
  Storefront: 'tenantId',
  TenantTheme: 'tenantId',
  TenantDomain: 'tenantId',
  Product: 'tenantId',
  ProductImage: 'tenantId',
  ProductSpecification: 'tenantId',
  ProductColor: 'tenantId',
  ProductAddon: 'tenantId',
  Customer: 'tenantId',
  Sale: 'tenantId',
  Warranty: 'tenantId',
  WarrantyClaim: 'tenantId',
  MaintenancePlanItem: 'tenantId',
  MaintenanceSchedule: 'tenantId',
  ServiceOrder: 'tenantId',
  ServiceOrderItem: 'tenantId',
  ReminderLog: 'tenantId',
  CustomerAccessCode: 'tenantId',
  CustomerSession: 'tenantId',
  Lead: 'tenantId',
  StoreSettings: 'tenantId',
  Subscription: 'tenantId',
  AuditLog: 'tenantId',
  StorefrontEvent: 'tenantId',
};

/** Erro de programação: consulta de loja fora de um contexto de tenant. */
export class TenantContextMissingError extends Error {
  constructor(model: string, operation: string) {
    super(`${model}.${operation} exige um tenant no contexto da requisição`);
    this.name = 'TenantContextMissingError';
  }
}

/** Erro de programação: tentativa de ler ou gravar dados de outra loja. */
export class TenantScopeViolationError extends Error {
  constructor(model: string, operation: string, detail: string) {
    super(`${model}.${operation}: ${detail}`);
    this.name = 'TenantScopeViolationError';
  }
}

const WHERE_OPERATIONS = new Set([
  'findUnique',
  'findUniqueOrThrow',
  'findFirst',
  'findFirstOrThrow',
  'findMany',
  'count',
  'aggregate',
  'groupBy',
  'delete',
  'deleteMany',
]);

const UPDATE_OPERATIONS = new Set([
  'update',
  'updateMany',
  'updateManyAndReturn',
]);

const CREATE_OPERATIONS = new Set([
  'create',
  'createMany',
  'createManyAndReturn',
]);

/**
 * Reescreve os argumentos de uma operação Prisma para restringi-la à loja
 * `tenantId`: filtra leituras/alterações e força o tenant em criações.
 * Lança erro se os argumentos tentarem apontar para outra loja.
 */
export function scopeArgs(
  model: Prisma.ModelName,
  operation: string,
  args: Args | undefined,
  tenantId: string,
): Args {
  const field = TENANT_FIELD[model];
  if (!field) return args ?? {};

  const violation = (detail: string) =>
    new TenantScopeViolationError(model, operation, detail);

  const scopeWhere = (where: unknown): Args => {
    const current = (where ?? {}) as Args;
    if (current[field] !== undefined && current[field] !== tenantId) {
      throw violation(`filtro por ${field} de outra loja`);
    }
    return { ...current, [field]: tenantId };
  };

  const assertNoTenantChange = (data: unknown): Args => {
    const current = (data ?? {}) as Args;
    if ('tenant' in current) {
      throw violation('use tenantId em vez da relação tenant');
    }
    if (current[field] !== undefined && current[field] !== tenantId) {
      throw violation(`alteração de ${field} para outra loja`);
    }
    return current;
  };

  const withTenant = (data: unknown): Args => ({
    ...assertNoTenantChange(data),
    [field]: tenantId,
  });

  const input = args ?? {};

  if (WHERE_OPERATIONS.has(operation)) {
    return { ...input, where: scopeWhere(input['where']) };
  }
  if (UPDATE_OPERATIONS.has(operation)) {
    return {
      ...input,
      where: scopeWhere(input['where']),
      data: assertNoTenantChange(input['data']),
    };
  }
  if (CREATE_OPERATIONS.has(operation)) {
    if (model === 'Tenant') throw violation('criação de loja fora do escopo');
    const data = input['data'];
    return {
      ...input,
      data: Array.isArray(data) ? data.map(withTenant) : withTenant(data),
    };
  }
  if (operation === 'upsert') {
    if (model === 'Tenant') throw violation('criação de loja fora do escopo');
    return {
      ...input,
      where: scopeWhere(input['where']),
      create: withTenant(input['create']),
      update: assertNoTenantChange(input['update']),
    };
  }
  throw violation('operação não suportada no cliente com escopo');
}

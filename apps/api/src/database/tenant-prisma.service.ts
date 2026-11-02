import { Injectable } from '@nestjs/common';
import { ClsService } from 'nestjs-cls';
import type { RequestContext } from '../common/context/request-context';
import { Prisma } from '../generated/prisma/client';
import { PrismaService } from './prisma.service';
import {
  TENANT_FIELD,
  TenantContextMissingError,
  scopeArgs,
} from './tenant-scope';

function createTenantClient(
  prisma: PrismaService,
  getTenantId: () => string | undefined,
) {
  return prisma.$extends({
    name: 'tenant-scope',
    query: {
      $allModels: {
        $allOperations({ model, operation, args, query }) {
          if (!TENANT_FIELD[model as Prisma.ModelName]) return query(args);
          const tenantId = getTenantId();
          if (!tenantId) throw new TenantContextMissingError(model, operation);
          return query(
            scopeArgs(
              model as Prisma.ModelName,
              operation,
              args as Record<string, unknown>,
              tenantId,
            ) as typeof args,
          );
        },
      },
    },
  });
}

export type TenantPrismaClient = ReturnType<typeof createTenantClient>;

/**
 * Acesso ao banco restrito à loja da requisição atual.
 *
 * Use `client` em todo código que lida com dados de loja. Consultas a modelos
 * com escopo recebem `tenantId` automaticamente e falham se não houver tenant
 * no contexto. O PrismaService "cru" fica para código de plataforma
 * (autenticação, Super Admin) que precisa enxergar várias lojas.
 *
 * Limite: filtros só valem para o modelo da operação. Relações aninhadas
 * (`include`/`select`, escritas aninhadas) não são reescritas — o banco
 * impede vínculos cruzados entre lojas via FKs compostas.
 */
@Injectable()
export class TenantPrismaService {
  readonly client: TenantPrismaClient;

  constructor(
    prisma: PrismaService,
    private readonly cls: ClsService<RequestContext>,
  ) {
    this.client = createTenantClient(prisma, () => this.cls.get('tenantId'));
  }

  /**
   * Executa `fn` no contexto da loja informada (jobs, Super Admin agindo em
   * uma loja). O chamador é responsável por já ter autorizado o acesso.
   */
  runInTenant<T>(tenantId: string, fn: () => Promise<T>): Promise<T> {
    // O await precisa ficar dentro do contexto: queries do Prisma são
    // preguiçosas e só executam quando aguardadas.
    return this.cls.run({ ifNested: 'inherit' }, async () => {
      this.cls.set('tenantId', tenantId);
      return await fn();
    });
  }
}

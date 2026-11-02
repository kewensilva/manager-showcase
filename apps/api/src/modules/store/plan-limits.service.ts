import { ForbiddenException, Injectable } from '@nestjs/common';
import { TenantPrismaService } from '../../database/tenant-prisma.service';
import {
  ProductStatus,
  SubscriptionStatus,
} from '../../generated/prisma/enums';

export interface PlanUsage {
  planName: string | null;
  maxProducts: number | null;
  maxUsers: number | null;
  products: number;
  users: number;
}

/**
 * Limites do plano vigente da loja. Produtos arquivados não contam; usuários
 * contam membros e convites pendentes. Sem assinatura vigente, não há limite
 * (controle manual pelo Super Admin no MVP).
 */
@Injectable()
export class PlanLimitsService {
  constructor(private readonly db: TenantPrismaService) {}

  async usage(): Promise<PlanUsage> {
    const [subscription, products, members, invites] = await Promise.all([
      this.db.client.subscription.findFirst({
        where: {
          status: { in: [SubscriptionStatus.TRIAL, SubscriptionStatus.ACTIVE] },
        },
        include: { plan: true },
      }),
      this.db.client.product.count({
        where: { status: { not: ProductStatus.ARCHIVED } },
      }),
      this.db.client.membership.count(),
      this.db.client.inviteToken.count({
        where: {
          acceptedAt: null,
          revokedAt: null,
          expiresAt: { gt: new Date() },
        },
      }),
    ]);
    return {
      planName: subscription?.plan.name ?? null,
      maxProducts: subscription?.plan.maxProducts ?? null,
      maxUsers: subscription?.plan.maxUsers ?? null,
      products,
      users: members + invites,
    };
  }

  async assertCanAddProduct(): Promise<void> {
    const usage = await this.usage();
    if (usage.maxProducts !== null && usage.products >= usage.maxProducts) {
      throw new ForbiddenException(
        `O plano ${usage.planName} permite até ${usage.maxProducts} produtos. Arquive algum ou fale com o suporte.`,
      );
    }
  }

  async assertCanAddUser(): Promise<void> {
    const usage = await this.usage();
    if (usage.maxUsers !== null && usage.users >= usage.maxUsers) {
      throw new ForbiddenException(
        `O plano ${usage.planName} permite até ${usage.maxUsers} usuários.`,
      );
    }
  }
}

import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ClsService } from 'nestjs-cls';
import { PrismaService } from '../../database/prisma.service';
import {
  MembershipRole,
  TenantStatus,
  UserStatus,
} from '../../generated/prisma/enums';
import type { AuthenticatedRequest } from '../auth/auth-user';
import type { RequestContext } from '../context/request-context';

export const STORE_ROLES_KEY = 'storeRoles';

/**
 * Valida no banco o vínculo do usuário com a loja ativa da sessão e, só então,
 * define o tenant da requisição. É o único ponto que preenche `tenantId` para
 * rotas do painel do lojista.
 */
@Injectable()
export class StoreAccessGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
    private readonly cls: ClsService<RequestContext>,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const tenantId = request.user?.activeTenantId;
    if (!request.user || !tenantId) {
      throw new ForbiddenException('Nenhuma loja selecionada');
    }

    const membership = await this.prisma.membership.findUnique({
      where: { userId_tenantId: { userId: request.user.userId, tenantId } },
      select: {
        role: true,
        user: { select: { status: true } },
        tenant: { select: { status: true } },
      },
    });
    if (
      !membership ||
      membership.user.status !== UserStatus.ACTIVE ||
      membership.tenant.status === TenantStatus.CANCELED
    ) {
      throw new ForbiddenException('Sem acesso a esta loja');
    }

    const allowed =
      this.reflector.getAllAndOverride<MembershipRole[]>(STORE_ROLES_KEY, [
        context.getHandler(),
        context.getClass(),
      ]) ?? [];
    if (!allowed.includes(membership.role)) {
      throw new ForbiddenException('Permissão insuficiente nesta loja');
    }

    request.membership = { tenantId, role: membership.role };
    this.cls.set('tenantId', tenantId);
    return true;
  }
}

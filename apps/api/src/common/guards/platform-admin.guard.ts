import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { PlatformRole, UserStatus } from '../../generated/prisma/enums';
import type { AuthenticatedRequest } from '../auth/auth-user';

/**
 * Exige Super Admin. Confere no banco (e não só no token) para que bloqueio
 * ou remoção do papel tenham efeito imediato.
 */
@Injectable()
export class PlatformAdminGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const { user } = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (user?.platformRole !== PlatformRole.SUPER_ADMIN) {
      throw new ForbiddenException('Acesso restrito ao Super Admin');
    }

    const current = await this.prisma.user.findUnique({
      where: { id: user.userId },
      select: { status: true, platformRole: true },
    });
    if (
      current?.status !== UserStatus.ACTIVE ||
      current.platformRole !== PlatformRole.SUPER_ADMIN
    ) {
      throw new ForbiddenException('Acesso restrito ao Super Admin');
    }
    return true;
  }
}

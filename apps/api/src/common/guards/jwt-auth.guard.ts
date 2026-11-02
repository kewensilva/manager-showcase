import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { ClsService } from 'nestjs-cls';
import type {
  AccessTokenPayload,
  AuthenticatedRequest,
} from '../auth/auth-user';
import type { RequestContext } from '../context/request-context';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';

/**
 * Guard global: toda rota exige access token válido, exceto as marcadas com
 * @Public(). Só valida a assinatura; checagens de banco (usuário bloqueado,
 * vínculo com a loja) ficam nos guards específicos.
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    private readonly cls: ClsService<RequestContext>,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const [scheme, token] = request.headers.authorization?.split(' ') ?? [];
    if (scheme !== 'Bearer' || !token) {
      throw new UnauthorizedException('Token de acesso ausente');
    }

    let payload: AccessTokenPayload;
    try {
      payload = await this.jwt.verifyAsync<AccessTokenPayload>(token);
    } catch {
      throw new UnauthorizedException('Token de acesso inválido ou expirado');
    }

    request.user = {
      userId: payload.sub,
      platformRole: payload.pr ?? null,
      activeTenantId: payload.tid ?? null,
    };
    this.cls.set('userId', payload.sub);
    return true;
  }
}

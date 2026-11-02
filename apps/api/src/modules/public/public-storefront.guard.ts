import {
  CanActivate,
  ExecutionContext,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  STOREFRONT_HOST_HEADER,
  normalizeHostname,
} from '@manager-showcase/shared/contracts';
import type { Request } from 'express';
import { ClsService } from 'nestjs-cls';
import type { RequestContext } from '../../common/context/request-context';
import { PrismaService } from '../../database/prisma.service';
import {
  DomainStatus,
  StorefrontStatus,
  TenantStatus,
} from '../../generated/prisma/enums';

export interface PublicStorefrontRequest extends Request {
  storefrontHost?: string;
}

/**
 * Resolve a loja da vitrine pública pelo hostname e define o tenant da
 * requisição. Só serve lojas com domínio ACTIVE, loja ACTIVE e vitrine
 * PUBLISHED com template definido; qualquer outro caso é 404.
 *
 * O hostname vem do cabeçalho `x-storefront-host` (enviado pelo servidor SSR)
 * ou do Host. Forjar o cabeçalho não dá acesso a nada além de dados públicos
 * de vitrines já publicadas.
 */
@Injectable()
export class PublicStorefrontGuard implements CanActivate {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cls: ClsService<RequestContext>,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context
      .switchToHttp()
      .getRequest<PublicStorefrontRequest>();
    const header = request.headers[STOREFRONT_HOST_HEADER];
    const hostname = normalizeHostname(
      typeof header === 'string' ? header : request.headers.host,
    );
    if (!hostname) throw new NotFoundException('Loja não encontrada');

    const domain = await this.prisma.tenantDomain.findUnique({
      where: { hostname },
      select: {
        status: true,
        tenantId: true,
        tenant: {
          select: {
            status: true,
            storefront: {
              select: { status: true, templateVersionId: true },
            },
          },
        },
      },
    });
    const storefront = domain?.tenant.storefront;
    if (
      domain?.status !== DomainStatus.ACTIVE ||
      domain.tenant.status !== TenantStatus.ACTIVE ||
      storefront?.status !== StorefrontStatus.PUBLISHED ||
      !storefront.templateVersionId
    ) {
      throw new NotFoundException('Loja não encontrada');
    }

    request.storefrontHost = hostname;
    this.cls.set('tenantId', domain.tenantId);
    return true;
  }
}

import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
  createParamDecorator,
} from '@nestjs/common';
import type { CookieOptions, Request, Response } from 'express';
import { ClsService } from 'nestjs-cls';
import type { RequestContext } from '../../common/context/request-context';
import { PrismaService } from '../../database/prisma.service';
import { hashToken } from './customer-portal.service';

export const CUSTOMER_COOKIE = 'customer_session';

/**
 * Cookie do portal, restrito às rotas do cliente. A vitrine repassa essas
 * rotas à API no mesmo host da loja, então o cookie fica no domínio dela.
 */
export function customerCookieOptions(): CookieOptions {
  return {
    httpOnly: true,
    secure: process.env['NODE_ENV'] === 'production',
    sameSite: 'lax',
    path: '/api/public/customer',
  };
}

export function setCustomerCookie(res: Response, token: string, expires: Date) {
  res.cookie(CUSTOMER_COOKIE, token, { ...customerCookieOptions(), expires });
}

export function clearCustomerCookie(res: Response) {
  res.clearCookie(CUSTOMER_COOKIE, customerCookieOptions());
}

export interface CustomerRequest extends Request {
  customer?: { id: string; sessionId: string };
}

/**
 * Exige a sessão do cliente. Roda depois do PublicStorefrontGuard e só aceita
 * sessões da loja do hostname: o cookie de uma loja não abre outra.
 */
@Injectable()
export class CustomerSessionGuard implements CanActivate {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cls: ClsService<RequestContext>,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<CustomerRequest>();
    const tenantId = this.cls.get('tenantId');
    const token: unknown = request.cookies?.[CUSTOMER_COOKIE];
    if (!tenantId || typeof token !== 'string' || !token) {
      throw new UnauthorizedException('Entre com seu CPF');
    }
    const session = await this.prisma.customerSession.findUnique({
      where: { tokenHash: hashToken(token) },
      select: {
        id: true,
        tenantId: true,
        customerId: true,
        expiresAt: true,
        revokedAt: true,
        lastUsedAt: true,
      },
    });
    if (
      !session ||
      session.tenantId !== tenantId ||
      session.revokedAt ||
      session.expiresAt < new Date()
    ) {
      throw new UnauthorizedException('Sessão expirada; entre de novo');
    }
    // Marca o uso no máximo uma vez por hora (evita escrita a cada clique).
    if (Date.now() - session.lastUsedAt.getTime() > 3_600_000) {
      await this.prisma.customerSession.update({
        where: { id: session.id },
        data: { lastUsedAt: new Date() },
      });
    }
    request.customer = { id: session.customerId, sessionId: session.id };
    return true;
  }
}

/** Cliente da sessão do portal (só em rotas com CustomerSessionGuard). */
export const CurrentCustomer = createParamDecorator(
  (_data: unknown, context: ExecutionContext) => {
    const customer = context
      .switchToHttp()
      .getRequest<CustomerRequest>().customer;
    if (!customer) throw new UnauthorizedException('Entre com seu CPF');
    return customer;
  },
);

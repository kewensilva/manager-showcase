import { timingSafeEqual } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';

export const INTERNAL_SECRET_HEADER = 'x-internal-secret';
export const CLIENT_IP_HEADER = 'x-client-ip';

function matches(received: string, expected: string): boolean {
  const a = Buffer.from(received);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Em serverless (Vercel), o SSR da vitrine chama a API pela internet e a
 * plataforma reescreve o X-Forwarded-For com o IP do próprio SSR. O SSR então
 * envia o IP do visitante em `x-client-ip`, autenticado por `x-internal-secret`.
 * Com o segredo válido, `req.ip` passa a ser o do visitante (rate limit,
 * auditoria, sessões); sem ele, os cabeçalhos são ignorados.
 */
export function clientIpMiddleware(secret: string | undefined) {
  return (req: Request, _res: Response, next: NextFunction) => {
    const provided = req.headers[INTERNAL_SECRET_HEADER];
    const clientIp = req.headers[CLIENT_IP_HEADER];
    if (
      secret &&
      typeof provided === 'string' &&
      typeof clientIp === 'string' &&
      clientIp.length <= 64 &&
      matches(provided, secret)
    ) {
      Object.defineProperty(req, 'ip', { value: clientIp, configurable: true });
    }
    next();
  };
}

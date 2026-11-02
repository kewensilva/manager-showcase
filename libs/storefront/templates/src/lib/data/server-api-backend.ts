import {
  FetchBackend,
  HttpBackend,
  HttpEvent,
  HttpRequest,
} from '@angular/common/http';
import { Injectable, Provider, REQUEST_CONTEXT, inject } from '@angular/core';
import { STOREFRONT_HOST_HEADER } from '@manager-showcase/shared/contracts';
import type { Observable } from 'rxjs';
import type { StorefrontRequestContext } from './store-context';

/**
 * Backend HTTP do servidor: chamadas relativas a `/api/` vão direto à API
 * interna, com o hostname da vitrine e o IP do visitante. A URL nunca é
 * derivada do Host da requisição, o que evita SSRF por Host forjado.
 *
 * Fica no backend (depois de todos os interceptores) para que o cache de
 * transferência do SSR use a URL relativa como chave — a mesma que o
 * navegador pede —, e a página hidratada reaproveite as respostas.
 */
@Injectable()
export class ServerApiBackend implements HttpBackend {
  private readonly fetch = inject(FetchBackend);
  private readonly context = inject(REQUEST_CONTEXT, {
    optional: true,
  }) as StorefrontRequestContext | null;

  handle(req: HttpRequest<unknown>): Observable<HttpEvent<unknown>> {
    const context = this.context;
    if (!context || !req.url.startsWith('/api/')) return this.fetch.handle(req);
    return this.fetch.handle(
      req.clone({
        url: `${context.apiUrl}${req.url.slice('/api'.length)}`,
        setHeaders: {
          [STOREFRONT_HOST_HEADER]: context.host,
          ...(context.clientIp ? { 'X-Forwarded-For': context.clientIp } : {}),
        },
      }),
    );
  }
}

/** Providers só do servidor (app.config.server.ts). */
export function provideStorefrontServer(): Provider[] {
  return [
    ServerApiBackend,
    { provide: HttpBackend, useExisting: ServerApiBackend },
  ];
}

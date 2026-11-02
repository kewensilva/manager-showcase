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
 * Caminho `/api/...` (com query) de uma chamada à API da própria vitrine, ou
 * null. No SSR o Angular transforma `/api/x` em `http://<host da loja>/api/x`
 * antes de chegar ao backend, então as duas formas são aceitas — a absoluta
 * só quando o host é o da vitrine resolvida.
 */
export function apiPath(url: string, storeHost: string): string | null {
  if (url.startsWith('/api/')) return url;
  try {
    const parsed = new URL(url);
    return parsed.hostname === storeHost && parsed.pathname.startsWith('/api/')
      ? `${parsed.pathname}${parsed.search}`
      : null;
  } catch {
    return null;
  }
}

/**
 * Backend HTTP do servidor: chamadas à API da vitrine vão direto à API
 * interna, com o hostname da vitrine e o IP do visitante. A URL nunca é
 * derivada do Host da requisição, o que evita SSRF por Host forjado e uma
 * volta desnecessária pela internet.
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
    const path = context ? apiPath(req.url, context.host) : null;
    if (!context || !path) return this.fetch.handle(req);
    return this.fetch.handle(
      req.clone({
        url: `${context.apiUrl}${path.slice('/api'.length)}`,
        setHeaders: {
          [STOREFRONT_HOST_HEADER]: context.host,
          ...(context.clientIp ? { 'X-Forwarded-For': context.clientIp } : {}),
          ...context.apiHeaders,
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

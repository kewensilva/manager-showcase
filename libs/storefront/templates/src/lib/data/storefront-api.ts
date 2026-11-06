import { isPlatformBrowser } from '@angular/common';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, PLATFORM_ID, inject } from '@angular/core';
import type {
  LeadInput,
  PortalView,
  ProductQuery,
} from '@manager-showcase/shared/contracts';
import { firstValueFrom } from 'rxjs';

const BASE = '/api/public';

/** Monta a URL do catálogo (usada também por httpResource nas páginas). */
export function productsUrl(query: ProductQuery = {}): string {
  let params = new HttpParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== '') {
      params = params.set(key, String(value));
    }
  }
  const qs = params.toString();
  return `${BASE}/products${qs ? `?${qs}` : ''}`;
}

export function productUrl(slug: string): string {
  return `${BASE}/products/${encodeURIComponent(slug)}`;
}

/** Veículos do comparador, na ordem pedida (máx. COMPARE_MAX). */
export function compareUrl(slugs: string[]): string {
  return `${BASE}/compare?slugs=${slugs.map(encodeURIComponent).join(',')}`;
}

/** Ações do visitante (envio de contato, clique no WhatsApp). */
@Injectable({ providedIn: 'root' })
export class StorefrontApi {
  private readonly http = inject(HttpClient);
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));

  createLead(input: LeadInput): Promise<unknown> {
    return firstValueFrom(this.http.post(`${BASE}/leads`, input));
  }

  // ─── Portal do cliente ("Minha moto") ──────────────────────────────────

  /** Pede o código de acesso (enviado ao e-mail cadastrado na loja). */
  requestPortalCode(document: string): Promise<unknown> {
    return firstValueFrom(
      this.http.post(`${BASE}/customer/login`, { document }),
    );
  }

  verifyPortalCode(document: string, code: string): Promise<unknown> {
    return firstValueFrom(
      this.http.post(`${BASE}/customer/verify`, { document, code }),
    );
  }

  portal(): Promise<PortalView> {
    return firstValueFrom(this.http.get<PortalView>(`${BASE}/customer/me`));
  }

  requestMaintenance(id: string): Promise<unknown> {
    return firstValueFrom(
      this.http.post(`${BASE}/customer/maintenance/${id}/request`, {}),
    );
  }

  portalLogout(): Promise<unknown> {
    return firstValueFrom(this.http.post(`${BASE}/customer/logout`, {}));
  }

  /** Conta o clique sem atrasar a abertura do WhatsApp. */
  trackWhatsappClick(productSlug?: string): void {
    if (!this.browser) return;
    const body = JSON.stringify(productSlug ? { productSlug } : {});
    const url = `${BASE}/events/whatsapp-click`;
    const sent =
      typeof navigator.sendBeacon === 'function' &&
      navigator.sendBeacon(url, new Blob([body], { type: 'application/json' }));
    if (!sent) {
      void fetch(url, {
        method: 'POST',
        body,
        headers: { 'Content-Type': 'application/json' },
        keepalive: true,
      }).catch(() => undefined);
    }
  }
}

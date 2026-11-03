import { isPlatformServer } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import {
  DOCUMENT,
  EnvironmentProviders,
  Injectable,
  PLATFORM_ID,
  REQUEST_CONTEXT,
  TransferState,
  computed,
  inject,
  makeStateKey,
  provideAppInitializer,
  signal,
} from '@angular/core';
import type { StorefrontView } from '@manager-showcase/shared/contracts';
import { firstValueFrom } from 'rxjs';

/**
 * Dados que o servidor SSR (server.ts) entrega ao Angular a cada requisição.
 * A loja já vem resolvida pelo hostname; o app nunca resolve por conta própria.
 */
export interface StorefrontRequestContext {
  storefront: StorefrontView;
  /** Hostname normalizado da vitrine. */
  host: string;
  /** URL interna da API (só no servidor). */
  apiUrl: string;
  /** IP do visitante, repassado à API para rate limit. */
  clientIp?: string;
  /** Cabeçalhos extras para a API (ex.: segredo interno); só no servidor. */
  apiHeaders?: Record<string, string>;
}

const STOREFRONT_KEY = makeStateKey<StorefrontView>('storefront');

/**
 * Loja vazia usada só quando o servidor inicializa o app sem requisição
 * (extração de rotas no build). Em execução, o server.ts sempre fornece a
 * loja resolvida e hostnames desconhecidos nem chegam ao Angular.
 */
const BUILD_PLACEHOLDER: StorefrontView = {
  tenantId: '',
  template: { key: 'classic', version: 1 },
  store: {
    name: 'Vitrine',
    whatsappNumber: null,
    phone: null,
    email: null,
    about: null,
    addressLine: null,
    city: null,
    state: null,
    postalCode: null,
    openingHours: {},
    socialLinks: {},
  },
  theme: {
    displayName: 'Vitrine',
    primaryColor: '#1F6FEB',
    secondaryColor: '#0D1117',
    logoUrl: null,
    bannerUrl: null,
    faviconUrl: null,
    settings: {},
  },
  seo: { title: 'Vitrine', description: '', canonicalOrigin: '' },
};

/** Loja da vitrine atual, disponível para templates e páginas. */
@Injectable({ providedIn: 'root' })
export class StoreContext {
  private readonly state = signal<StorefrontView | null>(null);

  readonly view = computed(() => {
    const view = this.state();
    if (!view) throw new Error('StoreContext usado antes da inicialização');
    return view;
  });
  readonly store = computed(() => this.view().store);
  readonly theme = computed(() => this.view().theme);
  readonly seo = computed(() => this.view().seo);
  readonly templateId = computed(
    () => `${this.view().template.key}@${this.view().template.version}`,
  );

  set(view: StorefrontView): void {
    this.state.set(view);
  }
}

/** Texto legível sobre uma cor (#RRGGBB): preto em cores claras, branco nas escuras. */
export function readableOn(hex: string): string {
  const match = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (!match) return '#fff';
  const [r, g, b] = match.slice(1).map((c) => {
    const v = parseInt(c, 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  // Ponto em que o contraste com preto e com branco se iguala.
  return luminance > 0.179 ? '#0a0a0a' : '#fff';
}

/** Aplica as cores e o favicon da loja no documento (também no SSR). */
function applyTheme(document: Document, view: StorefrontView): void {
  const root = document.documentElement;
  root.lang = 'pt-BR';
  root.style.setProperty('--store-primary', view.theme.primaryColor);
  root.style.setProperty('--store-secondary', view.theme.secondaryColor);
  root.style.setProperty(
    '--store-on-primary',
    readableOn(view.theme.primaryColor),
  );
  root.setAttribute('data-template', view.template.key);

  if (view.theme.faviconUrl) {
    let link = document.head.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (!link) {
      link = document.createElement('link');
      link.rel = 'icon';
      document.head.appendChild(link);
    }
    link.href = view.theme.faviconUrl;
  }
}

/**
 * Carrega a loja antes da primeira renderização: no servidor a partir do
 * contexto da requisição; no navegador a partir do TransferState (sem nova
 * chamada à API).
 */
export function provideStorefront(): EnvironmentProviders {
  return provideAppInitializer(async () => {
    const context = inject(StoreContext);
    const transfer = inject(TransferState);
    const document = inject(DOCUMENT);

    let view: StorefrontView | null;
    if (isPlatformServer(inject(PLATFORM_ID))) {
      const request = inject(
        REQUEST_CONTEXT,
      ) as StorefrontRequestContext | null;
      view = request?.storefront ?? BUILD_PLACEHOLDER;
      if (request) transfer.set(STOREFRONT_KEY, view);
    } else {
      view =
        transfer.get(STOREFRONT_KEY, null) ??
        (await firstValueFrom(
          inject(HttpClient).get<StorefrontView>('/api/public/storefront'),
        ));
    }
    context.set(view);
    applyTheme(document, view);
  });
}

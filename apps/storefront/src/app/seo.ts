import { DOCUMENT, Injectable, RESPONSE_INIT, inject } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { StoreContext } from '@manager-showcase/storefront/templates';

export interface PageSeo {
  /** Título da página; o nome da loja é acrescentado. */
  title?: string;
  description?: string;
  /** Caminho a partir da raiz, ex.: /veiculos/volt-city-3000 */
  path: string;
  image?: string | null;
  type?: 'website' | 'product';
  jsonLd?: Record<string, unknown>;
  noindex?: boolean;
}

/**
 * Metadados por página e por loja (renderizados no SSR): título, descrição,
 * URL canônica no domínio principal, Open Graph e dados estruturados.
 */
@Injectable({ providedIn: 'root' })
export class Seo {
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);
  private readonly document = inject(DOCUMENT);
  private readonly context = inject(StoreContext);
  private readonly response = inject(RESPONSE_INIT, { optional: true });

  set(page: PageSeo): void {
    const seo = this.context.seo();
    const storeName = this.context.store().name;
    const title = page.title ? `${page.title} | ${storeName}` : seo.title;
    const description = page.description ?? seo.description;
    const url = `${seo.canonicalOrigin}${page.path}`;
    const image = page.image ?? this.context.theme().bannerUrl;

    this.title.setTitle(title);
    this.meta.updateTag({ name: 'description', content: description });
    this.meta.updateTag({
      name: 'robots',
      content: page.noindex ? 'noindex' : 'index,follow',
    });
    this.meta.updateTag({ property: 'og:title', content: title });
    this.meta.updateTag({ property: 'og:description', content: description });
    this.meta.updateTag({ property: 'og:url', content: url });
    this.meta.updateTag({
      property: 'og:type',
      content: page.type ?? 'website',
    });
    this.meta.updateTag({ property: 'og:site_name', content: storeName });
    if (image) this.meta.updateTag({ property: 'og:image', content: image });
    else this.meta.removeTag("property='og:image'");

    this.setCanonical(url);
    this.setJsonLd(page.jsonLd);
  }

  /** Marca a resposta do SSR como 404 (sem efeito no navegador). */
  notFound(): void {
    if (this.response) this.response.status = 404;
  }

  private setCanonical(url: string): void {
    let link = this.document.head.querySelector<HTMLLinkElement>(
      'link[rel="canonical"]',
    );
    if (!link) {
      link = this.document.createElement('link');
      link.rel = 'canonical';
      this.document.head.appendChild(link);
    }
    link.href = url;
  }

  private setJsonLd(data: Record<string, unknown> | undefined): void {
    this.document.getElementById('ld-json')?.remove();
    if (!data) return;
    const script = this.document.createElement('script');
    script.id = 'ld-json';
    script.type = 'application/ld+json';
    // Escapa "<" para que o conteúdo nunca feche a tag <script>.
    script.textContent = JSON.stringify(data).replace(/</g, '\\u003c');
    this.document.head.appendChild(script);
  }
}

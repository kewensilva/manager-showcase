import { HttpErrorResponse, httpResource } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import type { ProductDetailView } from '@manager-showcase/shared/contracts';
import { formatSpecValue, specField } from '@manager-showcase/shared/vehicle';
import {
  CATEGORY_LABELS,
  CompareToggle,
  LeadForm,
  RegulatoryBadge,
  RegulatoryPanel,
  SpecSheetView,
  specValuesFromView,
  StoreContext,
  StoreImage,
  WhatsappLink,
  formatPrice,
  productUrl,
} from '@manager-showcase/storefront/templates';
import { Seo } from '../seo';

@Component({
  selector: 'sf-product-page',
  imports: [
    RouterLink,
    StoreImage,
    WhatsappLink,
    LeadForm,
    CompareToggle,
    RegulatoryBadge,
    RegulatoryPanel,
    SpecSheetView,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './page.scss',
  template: `
    <div class="page">
      <a class="back" routerLink="/veiculos">← Todos os veículos</a>

      @if (notFound()) {
        <h1>Veículo não encontrado</h1>
        <p class="notice">
          Ele pode ter sido vendido ou removido.
          <a routerLink="/veiculos">Ver outros veículos</a>
        </p>
      } @else if (product.error()) {
        <p class="notice">Não foi possível carregar este veículo.</p>
      } @else if (product.value(); as p) {
        <div class="product">
          <div class="gallery">
            <sf-image
              [src]="selected()?.url"
              [alt]="selected()?.altText ?? p.name"
              ratio="4 / 3"
              [eager]="true"
            />
            @if (p.images.length > 1) {
              <div class="thumbs">
                @for (image of p.images; track image.url; let i = $index) {
                  <button
                    type="button"
                    [class.active]="selected()?.url === image.url"
                    [attr.aria-label]="'Ver foto ' + (i + 1)"
                    (click)="selected.set(image)"
                  >
                    <sf-image [src]="image.url" [alt]="''" ratio="4 / 3" />
                  </button>
                }
              </div>
            }
          </div>

          <div class="info">
            <span class="category"
              >{{ categories[p.category] }}{{ p.year ? ' · ' + p.year : ''
              }}{{ p.condition === 'USED' ? ' · Usado' : '' }}</span
            >
            <h1>{{ p.name }}</h1>
            <p class="price">{{ price(p.price) }}</p>
            <sf-whatsapp-link
              label="Tenho interesse"
              [productSlug]="p.slug"
              [message]="
                'Olá! Tenho interesse no ' +
                p.name +
                '. Pode me passar mais informações?'
              "
            />

            @if (highlights().length) {
              <ul class="highlights">
                @for (h of highlights(); track h.label) {
                  <li>
                    <strong>{{ h.value }}</strong>
                    <span>{{ h.label }}</span>
                  </li>
                }
              </ul>
            }
            @if (p.colors.length || p.addons.length) {
              <a
                class="customize"
                [routerLink]="['/veiculos', p.slug, 'personalizar']"
                >Personalizar e ver o total</a
              >
            }
            <div class="cta-row">
              <sf-compare-toggle [item]="compareItem()" />
              <sf-regulatory-badge [value]="p.regulatoryClass" />
            </div>
          </div>
        </div>

        @if (p.description) {
          <section>
            <h2>Sobre o veículo</h2>
            <p class="text">{{ p.description }}</p>
          </section>
        }

        @if (p.regulatoryClass) {
          <section>
            <sf-regulatory-panel [value]="p.regulatoryClass" />
          </section>
        }

        @if (p.specification) {
          <section>
            <h2>Ficha técnica</h2>
            <sf-spec-sheet [spec]="p.specification" />
          </section>
        }

        <section class="contact">
          <h2>Fale com a loja sobre este veículo</h2>
          <sf-lead-form
            [productSlug]="p.slug"
            submitLabel="Quero ser contatado"
          />
        </section>
      } @else {
        <p class="count">Carregando…</p>
      }
    </div>
  `,
})
export class ProductPage {
  private readonly seo = inject(Seo);
  private readonly context = inject(StoreContext);

  /** Parâmetro de rota :slug. */
  readonly slug = input.required<string>();

  protected readonly categories = CATEGORY_LABELS;
  protected readonly price = formatPrice;
  protected readonly product = httpResource<ProductDetailView>(() =>
    productUrl(this.slug()),
  );
  protected readonly selected = linkedSignal(
    () => this.product.value()?.images[0] ?? null,
  );
  /** Números grandes do topo: o que mais pesa na escolha. */
  protected readonly highlights = computed(() => {
    const values = specValuesFromView(
      this.product.value()?.specification ?? null,
    );
    return (
      ['rangeKm', 'topSpeedKmh', 'chargingTimeHours', 'motorPowerW'] as const
    ).flatMap((key) => {
      const field = specField(key);
      const value = values[key];
      return field && value !== undefined
        ? [{ label: field.label, value: formatSpecValue(field, value) }]
        : [];
    });
  });
  protected readonly compareItem = computed(() => {
    const p = this.product.value();
    return {
      slug: p?.slug ?? this.slug(),
      name: p?.name ?? '',
      coverUrl: p?.images[0]?.url ?? null,
    };
  });
  protected readonly notFound = computed(() => {
    const error = this.product.error();
    return error instanceof HttpErrorResponse && error.status === 404;
  });

  constructor() {
    effect(() => {
      if (this.notFound()) {
        this.seo.notFound();
        this.seo.set({
          title: 'Veículo não encontrado',
          path: `/veiculos/${this.slug()}`,
          noindex: true,
        });
        return;
      }
      const p = this.product.value();
      if (!p) return;
      const description =
        p.description?.slice(0, 155) ??
        `${p.name} por ${formatPrice(p.price)} na ${this.context.store().name}.`;
      this.seo.set({
        title: p.name,
        description,
        path: `/veiculos/${p.slug}`,
        image: p.images[0]?.url,
        type: 'product',
        jsonLd: {
          '@context': 'https://schema.org',
          '@type': 'Product',
          name: p.name,
          description,
          image: p.images.map((i) => i.url),
          ...(p.brand ? { brand: { '@type': 'Brand', name: p.brand } } : {}),
          ...(p.model ? { model: p.model } : {}),
          ...(p.price
            ? {
                offers: {
                  '@type': 'Offer',
                  price: p.price,
                  priceCurrency: 'BRL',
                  availability: 'https://schema.org/InStock',
                  itemCondition:
                    p.condition === 'USED'
                      ? 'https://schema.org/UsedCondition'
                      : 'https://schema.org/NewCondition',
                  seller: {
                    '@type': 'AutoDealer',
                    name: this.context.store().name,
                  },
                },
              }
            : {}),
        },
      });
    });
  }
}

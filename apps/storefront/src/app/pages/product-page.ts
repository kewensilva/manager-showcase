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
import {
  CATEGORY_LABELS,
  LeadForm,
  StoreContext,
  StoreImage,
  WhatsappLink,
  formatPrice,
  productUrl,
} from '@manager-showcase/storefront/templates';
import { Seo } from '../seo';

@Component({
  selector: 'sf-product-page',
  imports: [RouterLink, StoreImage, WhatsappLink, LeadForm],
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

            @if (p.specification; as spec) {
              <h2>Especificações</h2>
              <dl class="specs">
                @if (spec.rangeKm) {
                  <dt>Autonomia</dt>
                  <dd>{{ spec.rangeKm }} km</dd>
                }
                @if (spec.topSpeedKmh) {
                  <dt>Velocidade máxima</dt>
                  <dd>{{ spec.topSpeedKmh }} km/h</dd>
                }
                @if (spec.motorPowerW) {
                  <dt>Potência do motor</dt>
                  <dd>{{ spec.motorPowerW }} W</dd>
                }
                @if (spec.batteryKwh) {
                  <dt>Bateria</dt>
                  <dd>{{ spec.batteryKwh }} kWh</dd>
                }
                @if (spec.chargingTimeHours) {
                  <dt>Tempo de recarga</dt>
                  <dd>{{ spec.chargingTimeHours }} h</dd>
                }
                @if (spec.weightKg) {
                  <dt>Peso</dt>
                  <dd>{{ spec.weightKg }} kg</dd>
                }
                @for (item of spec.extra; track item.label) {
                  <dt>{{ item.label }}</dt>
                  <dd>{{ item.value }}</dd>
                }
              </dl>
            }
          </div>
        </div>

        @if (p.description) {
          <section>
            <h2>Sobre o veículo</h2>
            <p class="text">{{ p.description }}</p>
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

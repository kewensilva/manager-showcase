import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { ProductCardView } from '@manager-showcase/shared/contracts';
import { CATEGORY_LABELS, formatPrice } from '../data/format';
import { StoreImage } from './store-image';

/** Card de veículo, usado no catálogo e nas home dos templates. */
@Component({
  selector: 'sf-product-card',
  imports: [RouterLink, StoreImage],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    a {
      display: grid;
      height: 100%;
      color: inherit;
      text-decoration: none;
      background: var(--card-bg, #fff);
      border: 1px solid var(--card-border, #e5e7eb);
      border-radius: var(--card-radius, 12px);
      overflow: hidden;
      transition:
        transform 0.15s,
        box-shadow 0.15s;
    }
    a:hover,
    a:focus-visible {
      transform: translateY(-2px);
      box-shadow: 0 8px 24px rgb(0 0 0 / 0.12);
    }
    .body {
      display: grid;
      gap: 6px;
      padding: 14px 16px 16px;
    }
    .category {
      font-size: 12px;
      font-weight: 600;
      letter-spacing: 0.04em;
      text-transform: uppercase;
      color: var(--store-primary);
    }
    h3 {
      margin: 0;
      font-size: 17px;
      line-height: 1.3;
    }
    .specs {
      display: flex;
      flex-wrap: wrap;
      gap: 4px 12px;
      font-size: 13px;
      opacity: 0.75;
    }
    .price {
      margin-top: 4px;
      font-size: 20px;
      font-weight: 700;
    }
  `,
  template: `
    @let p = product();
    <a [routerLink]="['/veiculos', p.slug]">
      <sf-image [src]="p.cover?.url" [alt]="p.cover?.altText ?? p.name" />
      <div class="body">
        <span class="category">{{ categories[p.category] }}</span>
        <h3>{{ p.name }}</h3>
        <span class="specs">
          @if (p.rangeKm) {
            <span>{{ p.rangeKm }} km de autonomia</span>
          }
          @if (p.topSpeedKmh) {
            <span>até {{ p.topSpeedKmh }} km/h</span>
          }
        </span>
        <span class="price">{{ price(p.price) }}</span>
      </div>
    </a>
  `,
})
export class ProductCard {
  readonly product = input.required<ProductCardView>();
  protected readonly categories = CATEGORY_LABELS;
  protected readonly price = formatPrice;
}

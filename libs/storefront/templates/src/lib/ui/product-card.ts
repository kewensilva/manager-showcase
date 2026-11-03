import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import type { ProductCardView } from '@manager-showcase/shared/contracts';
import { CATEGORY_LABELS, formatPrice } from '../data/format';
import { CompareToggle } from './compare-toggle';
import { RegulatoryBadge } from './regulatory-badge';
import { StoreImage } from './store-image';

/** Card de veículo, usado no catálogo e nas home dos templates. */
@Component({
  selector: 'sf-product-card',
  imports: [RouterLink, StoreImage, CompareToggle, RegulatoryBadge],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host {
      display: block;
    }
    article {
      display: grid;
      grid-template-rows: auto 1fr auto;
      height: 100%;
      background: var(--card-bg, #fff);
      border: 1px solid var(--card-border, #e5e7eb);
      border-radius: var(--card-radius, 12px);
      overflow: hidden;
      transition:
        transform 0.15s,
        box-shadow 0.15s;
    }
    article:hover,
    article:focus-within {
      transform: translateY(-2px);
      box-shadow: 0 8px 24px rgb(0 0 0 / 0.12);
    }
    a {
      display: contents;
      color: inherit;
      text-decoration: none;
    }
    .body {
      display: grid;
      align-content: start;
      gap: 6px;
      padding: 14px 16px 0;
    }
    .meta {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
    }
    .category {
      font-size: 12px;
      font-weight: 600;
      letter-spacing: 0.04em;
      text-transform: uppercase;
      color: var(--card-accent, var(--store-primary));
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
    .footer {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 10px 16px 16px;
    }
    .price {
      font-size: 20px;
      font-weight: 700;
    }
  `,
  template: `
    @let p = product();
    <article>
      <a [routerLink]="['/veiculos', p.slug]" [attr.aria-label]="p.name">
        <sf-image [src]="p.cover?.url" [alt]="p.cover?.altText ?? p.name" />
      </a>
      <a [routerLink]="['/veiculos', p.slug]" tabindex="-1">
        <div class="body">
          <div class="meta">
            <span class="category">{{ categories[p.category] }}</span>
            <sf-regulatory-badge [value]="p.regulatoryClass" />
          </div>
          <h3>{{ p.name }}</h3>
          <span class="specs">
            @if (p.rangeKm) {
              <span>{{ p.rangeKm }} km de autonomia</span>
            }
            @if (p.topSpeedKmh) {
              <span>até {{ p.topSpeedKmh }} km/h</span>
            }
          </span>
        </div>
      </a>
      <div class="footer">
        <span class="price">{{ price(p.price) }}</span>
        <sf-compare-toggle [item]="compareItem()" />
      </div>
    </article>
  `,
})
export class ProductCard {
  readonly product = input.required<ProductCardView>();
  protected readonly categories = CATEGORY_LABELS;
  protected readonly price = formatPrice;
  protected readonly compareItem = computed(() => {
    const p = this.product();
    return { slug: p.slug, name: p.name, coverUrl: p.cover?.url ?? null };
  });
}

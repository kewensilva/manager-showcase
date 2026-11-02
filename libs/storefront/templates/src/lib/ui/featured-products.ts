import { httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { ProductPage } from '@manager-showcase/shared/contracts';
import { productsUrl } from '../data/storefront-api';
import { ProductCard } from './product-card';

/** Grade de veículos em destaque (os mais recentes, destaques primeiro). */
@Component({
  selector: 'sf-featured-products',
  imports: [ProductCard],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .grid {
      display: grid;
      grid-template-columns: repeat(
        auto-fill,
        minmax(min(var(--card-min, 240px), 100%), 1fr)
      );
      gap: 20px;
    }
    .empty {
      opacity: 0.7;
    }
  `,
  template: `
    @if (products.value(); as page) {
      @if (page.items.length) {
        <div class="grid">
          @for (p of page.items; track p.slug) {
            <sf-product-card [product]="p" />
          }
        </div>
      } @else {
        <p class="empty">Em breve novos veículos por aqui.</p>
      }
    }
  `,
})
export class FeaturedProducts {
  readonly limit = input(6);
  protected readonly products = httpResource<ProductPage>(() =>
    productsUrl({ pageSize: this.limit() }),
  );
}

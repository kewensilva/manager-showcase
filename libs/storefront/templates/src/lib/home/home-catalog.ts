import { httpResource } from '@angular/common/http';
import { Injectable, computed } from '@angular/core';
import type {
  ProductCardView,
  ProductCategory,
  ProductPage,
} from '@manager-showcase/shared/contracts';
import { CATEGORY_LABELS } from '../data/format';
import { productsUrl } from '../data/storefront-api';

export interface CategoryTile {
  category: ProductCategory;
  label: string;
  count: number;
  coverUrl: string | null;
}

/**
 * Dados das páginas iniciais dos templates, numa única consulta ao catálogo
 * (destaques primeiro): veículo do hero, destaques, categorias e marcas.
 */
@Injectable({ providedIn: 'root' })
export class HomeCatalog {
  private readonly page = httpResource<ProductPage>(() =>
    productsUrl({ pageSize: 24 }),
  );

  readonly loaded = computed(() => this.page.hasValue());
  readonly products = computed<ProductCardView[]>(
    () => this.page.value()?.items ?? [],
  );
  /** Veículo do hero: o primeiro destaque com foto. */
  readonly hero = computed<ProductCardView | null>(
    () =>
      this.products().find((p) => p.featured && p.cover) ??
      this.products().find((p) => p.cover) ??
      this.products().at(0) ??
      null,
  );

  featured(limit: number): ProductCardView[] {
    return this.products().slice(0, limit);
  }

  readonly categories = computed<CategoryTile[]>(() => {
    const tiles = new Map<ProductCategory, CategoryTile>();
    for (const p of this.products()) {
      const tile = tiles.get(p.category) ?? {
        category: p.category,
        label: CATEGORY_LABELS[p.category],
        count: 0,
        coverUrl: null,
      };
      tile.count++;
      tile.coverUrl ??= p.cover?.url ?? null;
      tiles.set(p.category, tile);
    }
    return [...tiles.values()].sort((a, b) => b.count - a.count);
  });

  readonly brands = computed(() => [
    ...new Set(
      this.products()
        .map((p) => p.brand)
        .filter((b): b is string => !!b),
    ),
  ]);

  /** Quantos dispensam CNH (bike elétrica e autopropelido). */
  readonly noLicenseCount = computed(
    () =>
      this.products().filter(
        (p) =>
          p.regulatoryClass === 'EBIKE' ||
          p.regulatoryClass === 'SELF_PROPELLED',
      ).length,
  );
}

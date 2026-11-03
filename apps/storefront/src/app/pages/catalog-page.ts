import { httpResource } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  numberAttribute,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import type {
  LicenseFilter,
  ProductCategory,
  ProductPage,
  ProductQuery,
  ProductSort,
} from '@manager-showcase/shared/contracts';
import {
  CATEGORY_LABELS,
  ProductCard,
  StoreContext,
  productsUrl,
} from '@manager-showcase/storefront/templates';
import { Seo } from '../seo';

const SORTS: { value: ProductSort; label: string }[] = [
  { value: 'recent', label: 'Destaques' },
  { value: 'price_asc', label: 'Menor preço' },
  { value: 'price_desc', label: 'Maior preço' },
  { value: 'range_desc', label: 'Maior autonomia' },
];
const PAGE_SIZE = 12;

const optionalNumber = (value: unknown) =>
  value === undefined || value === null || value === ''
    ? undefined
    : numberAttribute(value);

/**
 * Catálogo com busca e filtros na URL (?category=&maxPrice=…), para que cada
 * combinação seja um link compartilhável e renderizável no SSR. O formulário
 * funciona até sem JavaScript (GET).
 */
@Component({
  selector: 'sf-catalog-page',
  imports: [RouterLink, ProductCard],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './page.scss',
  template: `
    <div class="page">
      <h1>Veículos</h1>

      <form
        class="filters"
        method="get"
        action="/veiculos"
        (submit)="apply($event)"
      >
        <label
          >Buscar
          <input
            name="search"
            type="search"
            [value]="search() ?? ''"
            placeholder="Modelo ou marca"
          />
        </label>
        <label
          >Categoria
          <select name="category">
            <option value="">Todas</option>
            @for (c of categories; track c[0]) {
              <option [value]="c[0]" [selected]="category() === c[0]">
                {{ c[1] }}
              </option>
            }
          </select>
        </label>
        <label
          >Preço até (R$)
          <input
            name="maxPrice"
            type="number"
            min="0"
            step="500"
            [value]="maxPrice() ?? ''"
          />
        </label>
        <label
          >Autonomia mínima (km)
          <input
            name="minRangeKm"
            type="number"
            min="0"
            step="10"
            [value]="minRangeKm() ?? ''"
          />
        </label>
        <label
          >Habilitação
          <select name="license">
            <option value="">Todas</option>
            <option value="none" [selected]="license() === 'none'">
              Sem CNH (bike elétrica e autopropelido)
            </option>
            <option value="required" [selected]="license() === 'required'">
              Exige CNH ou ACC
            </option>
          </select>
        </label>
        <label
          >Ordenar
          <select name="sort">
            @for (s of sorts; track s.value) {
              <option [value]="s.value" [selected]="sortValue() === s.value">
                {{ s.label }}
              </option>
            }
          </select>
        </label>
        <button type="submit">Filtrar</button>
      </form>

      @if (products.error()) {
        <p class="notice">
          Não foi possível carregar os veículos. Tente novamente.
        </p>
      } @else if (products.value(); as result) {
        <p class="count" aria-live="polite">
          {{ result.total }}
          {{
            result.total === 1 ? 'veículo encontrado' : 'veículos encontrados'
          }}
        </p>
        @if (result.items.length) {
          <div class="grid">
            @for (p of result.items; track p.slug) {
              <sf-product-card [product]="p" />
            }
          </div>
        } @else {
          <p class="notice">
            Nenhum veículo com esses filtros.
            <a routerLink="/veiculos">Limpar filtros</a>
          </p>
        }
        @if (pages() > 1) {
          <nav class="pager" aria-label="Paginação">
            @if (pageValue() > 1) {
              <a
                [routerLink]="[]"
                [queryParams]="{ page: pageValue() - 1 }"
                queryParamsHandling="merge"
                >← Anterior</a
              >
            }
            <span>Página {{ pageValue() }} de {{ pages() }}</span>
            @if (pageValue() < pages()) {
              <a
                [routerLink]="[]"
                [queryParams]="{ page: pageValue() + 1 }"
                queryParamsHandling="merge"
                >Próxima →</a
              >
            }
          </nav>
        }
      } @else {
        <p class="count">Carregando…</p>
      }
    </div>
  `,
})
export class CatalogPage {
  private readonly router = inject(Router);
  private readonly seo = inject(Seo);
  private readonly context = inject(StoreContext);

  // Parâmetros de query (withComponentInputBinding).
  readonly search = input<string>();
  readonly category = input<ProductCategory>();
  readonly maxPrice = input(undefined, { transform: optionalNumber });
  readonly minRangeKm = input(undefined, { transform: optionalNumber });
  readonly license = input<LicenseFilter>();
  readonly sort = input<ProductSort>();
  readonly page = input(undefined, { transform: optionalNumber });

  protected readonly categories = Object.entries(CATEGORY_LABELS);
  protected readonly sorts = SORTS;
  protected readonly sortValue = computed(() => this.sort() ?? 'recent');
  protected readonly pageValue = computed(() => Math.max(1, this.page() ?? 1));

  private readonly query = computed<ProductQuery>(() => ({
    search: this.search() || undefined,
    category: this.category() || undefined,
    maxPrice: this.maxPrice(),
    minRangeKm: this.minRangeKm(),
    license:
      this.license() === 'none' || this.license() === 'required'
        ? this.license()
        : undefined,
    sort: this.sortValue(),
    page: this.pageValue(),
    pageSize: PAGE_SIZE,
  }));

  protected readonly products = httpResource<ProductPage>(() =>
    productsUrl(this.query()),
  );
  protected readonly pages = computed(() =>
    Math.ceil((this.products.value()?.total ?? 0) / PAGE_SIZE),
  );

  constructor() {
    const category = this.category();
    this.seo.set({
      title: category ? CATEGORY_LABELS[category] : 'Veículos',
      description: `Catálogo de veículos elétricos da ${this.context.store().name}.`,
      path: '/veiculos',
    });
  }

  /** Com JavaScript, aplica os filtros sem recarregar a página. */
  protected apply(event: SubmitEvent): void {
    event.preventDefault();
    const data = new FormData(event.target as HTMLFormElement);
    const queryParams: Record<string, string | null> = {};
    for (const key of [
      'search',
      'category',
      'maxPrice',
      'minRangeKm',
      'license',
      'sort',
    ]) {
      const value = String(data.get(key) ?? '').trim();
      queryParams[key] =
        value && !(key === 'sort' && value === 'recent') ? value : null;
    }
    queryParams['page'] = null;
    void this.router.navigate(['/veiculos'], { queryParams });
  }
}

import { httpResource } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import {
  COMPARE_MAX,
  type ProductDetailView,
} from '@manager-showcase/shared/contracts';
import {
  REGULATORY_DISCLAIMER,
  REGULATORY_INFO,
  SPEC_FIELDS,
  SPEC_GROUPS,
  type SpecField,
  formatSpecValue,
} from '@manager-showcase/shared/vehicle';
import {
  CATEGORY_LABELS,
  CompareSelection,
  RegulatoryBadge,
  StoreImage,
  WhatsappLink,
  compareUrl,
  formatPrice,
  specValuesFromView,
} from '@manager-showcase/storefront/templates';
import { Seo } from '../seo';

interface Row {
  label: string;
  cells: string[];
  /** Índices das colunas com o melhor valor (só quando há diferença). */
  best: number[];
  differs: boolean;
  badge?: boolean;
}

interface Section {
  label: string;
  rows: Row[];
}

const parseSlugs = (value: unknown): string[] =>
  typeof value === 'string'
    ? [
        ...new Set(
          value
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
        ),
      ].slice(0, COMPARE_MAX)
    : [];

function bestOf(field: SpecField, values: unknown[]): number[] {
  if (field.kind !== 'number' || !field.better) return [];
  const numbers = values.map((v) => (typeof v === 'number' ? v : null));
  const present = numbers.filter((v): v is number => v !== null);
  if (present.length < 2 || new Set(present).size === 1) return [];
  const target =
    field.better === 'higher' ? Math.max(...present) : Math.min(...present);
  return numbers.flatMap((v, i) => (v === target ? [i] : []));
}

/**
 * Comparador lado a lado (até 4 veículos), no estilo das fichas da Apple:
 * mesmas linhas para todos, melhor valor destacado e opção de ver só o que
 * muda. A comparação é a URL (/comparar?v=a,b,c), fácil de compartilhar.
 */
@Component({
  selector: 'sf-compare-page',
  imports: [RouterLink, StoreImage, WhatsappLink, RegulatoryBadge],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './page.scss',
  styles: `
    .toolbar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      margin-bottom: 16px;
    }
    .toolbar label {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      font-weight: 600;
      cursor: pointer;
    }
    .toolbar input {
      width: 18px;
      height: 18px;
      accent-color: var(--store-primary);
    }
    .scroller {
      overflow-x: auto;
      /* Sem padding lateral: a coluna fixa encosta na borda da rolagem. */
      padding-bottom: 8px;
    }
    table {
      width: 100%;
      min-width: calc(140px + var(--cols) * 170px);
      border-collapse: separate;
      border-spacing: 0;
      table-layout: fixed;
    }
    col.labels {
      width: clamp(130px, 22%, 220px);
    }
    th,
    td {
      padding: 12px 12px;
      border-bottom: 1px solid var(--card-border, #e5e7eb);
      text-align: left;
      vertical-align: top;
      overflow-wrap: anywhere;
    }
    tbody th[scope='row'] {
      position: sticky;
      left: 0;
      z-index: 1;
      background: var(--page-bg, #fff);
      font-weight: 500;
      /* Sem opacity: a coluna fixa precisa ser opaca sobre as células. */
      color: color-mix(in srgb, currentColor 80%, var(--page-bg, #fff));
    }
    thead th {
      background: var(--page-bg, #fff);
      vertical-align: bottom;
    }
    thead th:first-child {
      position: sticky;
      left: 0;
      z-index: 2;
    }
    .product {
      display: grid;
      gap: 8px;
    }
    .product sf-image {
      border-radius: var(--card-radius, 12px);
    }
    .product h2 {
      margin: 0;
      font-size: 17px;
    }
    .product .price {
      font-size: 20px;
      font-weight: 800;
    }
    .product .links {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px 12px;
      font-size: 14px;
    }
    .remove {
      justify-self: start;
      padding: 0;
      border: 0;
      background: none;
      color: inherit;
      font: inherit;
      font-size: 13px;
      text-decoration: underline;
      opacity: 0.7;
      cursor: pointer;
    }
    .add {
      display: grid;
      place-items: center;
      gap: 6px;
      min-height: 180px;
      border: 2px dashed var(--card-border, #d1d5db);
      border-radius: var(--card-radius, 12px);
      text-align: center;
      text-decoration: none;
      font-weight: 700;
    }
    .add span {
      font-size: 32px;
      line-height: 1;
    }
    .group th {
      padding-top: 28px;
      font-size: 18px;
      font-weight: 800;
      border-bottom: 2px solid var(--store-primary);
      background: var(--page-bg, #fff);
    }
    .group th:first-child {
      position: sticky;
      left: 0;
      z-index: 1;
    }
    .group th.name {
      font-size: 13px;
      font-weight: 700;
      opacity: 0.6;
      vertical-align: bottom;
    }
    td.best {
      font-weight: 800;
      color: var(--best-color, var(--store-primary));
    }
    td.best::after {
      content: ' ★';
      font-size: 12px;
    }
    tr.same td {
      opacity: 0.75;
    }
    .add-inline,
    .swipe-hint {
      display: none;
    }
    .m-group,
    .m-label {
      display: none;
    }

    /* Celular: só os veículos ocupam a largura (dois cabem lado a lado); o
       nome de cada item vai numa linha acima dos valores. Com 3 ou 4, a
       tabela rola para o lado. */
    @media (max-width: 640px) {
      .toolbar {
        gap: 8px 16px;
      }
      .add-inline {
        display: inline;
        font-weight: 700;
      }
      .swipe-hint {
        display: block;
        margin: -8px 0 12px;
        font-size: 13px;
        opacity: 0.7;
      }
      table {
        min-width: calc(var(--n) * 50%);
      }
      col.labels,
      col.add-col {
        width: 0;
      }
      tbody th[scope='row'],
      thead th:first-child,
      .group th:first-child,
      .add-col {
        width: 0;
        padding: 0;
        border: 0;
        font-size: 0;
        overflow: hidden;
      }
      .add-col * {
        display: none;
      }
      th,
      td {
        padding: 8px 10px;
        font-size: 15px;
      }
      .m-group,
      .m-label {
        display: table-row;
      }
      .m-group th,
      .m-label th {
        position: static;
        background: var(--page-bg, #fff);
      }
      .m-group th span,
      .m-label th span {
        /* Fica visível mesmo com a tabela rolada para o lado. */
        position: sticky;
        left: 10px;
        display: inline-block;
      }
      .m-group th {
        padding: 24px 10px 4px;
        border-bottom: 0;
        font-size: 18px;
        font-weight: 800;
      }
      .group th.name {
        padding-top: 4px;
        font-size: 12px;
      }
      .m-label th {
        padding: 12px 10px 0;
        border-bottom: 0;
        font-size: 13px;
        font-weight: 600;
        opacity: 0.7;
      }
      .product {
        gap: 6px;
      }
      .product h2 {
        font-size: 15px;
      }
      .product .price {
        font-size: 17px;
      }
      /* O WhatsApp de cada veículo fica no botão flutuante e na página dele. */
      .product .links {
        display: none;
      }
    }

    .disclaimer {
      margin-top: 20px;
      font-size: 12px;
      opacity: 0.65;
    }
    .empty {
      display: grid;
      gap: 12px;
      justify-items: start;
    }
    .cta {
      display: inline-flex;
      align-items: center;
      min-height: 44px;
      padding: 0 20px;
      border-radius: var(--button-radius, 999px);
      background: var(--store-primary);
      color: var(--store-on-primary, #fff);
      font-weight: 700;
      text-decoration: none;
    }
  `,
  template: `
    <div class="page">
      <a class="back" routerLink="/veiculos">← Todos os veículos</a>
      <h1>Comparar veículos</h1>

      @if (products.error()) {
        <p class="notice">Não foi possível carregar a comparação.</p>
      } @else if (slugs().length && !products.value()) {
        <p class="count">Carregando…</p>
      } @else if (items().length < 2) {
        <div class="empty">
          <p class="notice">
            Escolha pelo menos dois veículos no catálogo, marcando
            <strong>Comparar</strong>, para vê-los lado a lado.
          </p>
          <a class="cta" routerLink="/veiculos">Escolher veículos</a>
        </div>
      } @else {
        <div class="toolbar">
          <p class="count">
            {{ items().length }} veículos · ★ melhor valor em cada item
          </p>
          <label>
            <input
              type="checkbox"
              [checked]="onlyDifferences()"
              (change)="onlyDifferences.set(!onlyDifferences())"
            />
            Mostrar só diferenças
          </label>
          @if (items().length < max) {
            <a class="add-inline" routerLink="/veiculos">+ Adicionar veículo</a>
          }
        </div>
        @if (items().length > 2) {
          <p class="swipe-hint">
            Arraste para o lado para ver todos os veículos.
          </p>
        }

        <div
          class="scroller"
          [style.--cols]="columns()"
          [style.--n]="items().length"
        >
          <table>
            <colgroup>
              <col class="labels" />
              @for (p of items(); track p.slug) {
                <col />
              }
              @if (items().length < max) {
                <col class="add-col" />
              }
            </colgroup>
            <thead>
              <tr>
                <th scope="col"><span class="sr-only">Item</span></th>
                @for (p of items(); track p.slug) {
                  <th scope="col">
                    <div class="product">
                      <sf-image
                        [src]="p.images[0]?.url"
                        [alt]="p.images[0]?.altText ?? p.name"
                      />
                      <h2>
                        <a [routerLink]="['/veiculos', p.slug]">{{ p.name }}</a>
                      </h2>
                      <span class="price">{{ price(p.price) }}</span>
                      <div class="links">
                        <sf-whatsapp-link
                          label="Tenho interesse"
                          [productSlug]="p.slug"
                          [message]="
                            'Olá! Estou comparando e tenho interesse no ' +
                            p.name +
                            '.'
                          "
                        />
                      </div>
                      <button
                        type="button"
                        class="remove"
                        (click)="remove(p.slug)"
                      >
                        Remover
                      </button>
                    </div>
                  </th>
                }
                @if (items().length < max) {
                  <th scope="col" class="add-col">
                    <a class="add" routerLink="/veiculos">
                      <span aria-hidden="true">+</span>
                      Adicionar veículo
                    </a>
                  </th>
                }
              </tr>
            </thead>
            @for (section of visibleSections(); track section.label) {
              <tbody>
                <!-- No celular, títulos e rótulos viram linhas próprias acima
                     dos valores, para os veículos caberem lado a lado. -->
                <tr class="m-group" aria-hidden="true">
                  <th [attr.colspan]="columns() + 1">
                    <span>{{ section.label }}</span>
                  </th>
                </tr>
                <tr class="group">
                  <th scope="rowgroup">{{ section.label }}</th>
                  <!-- Nomes repetidos em cada seção: o cabeçalho da tabela
                       não fica fixo dentro da rolagem horizontal. -->
                  @for (p of items(); track p.slug) {
                    <th scope="col" class="name">{{ p.name }}</th>
                  }
                  @if (items().length < max) {
                    <th class="add-col"></th>
                  }
                </tr>
                @for (row of section.rows; track row.label) {
                  <tr
                    class="m-label"
                    [class.same]="!row.differs"
                    aria-hidden="true"
                  >
                    <th [attr.colspan]="columns() + 1">
                      <span>{{ row.label }}</span>
                    </th>
                  </tr>
                  <tr [class.same]="!row.differs">
                    <th scope="row">{{ row.label }}</th>
                    @for (cell of row.cells; track $index; let i = $index) {
                      <td [class.best]="row.best.includes(i)">
                        @if (row.badge) {
                          <sf-regulatory-badge
                            [value]="items()[i].regulatoryClass"
                          />
                        } @else {
                          {{ cell }}
                        }
                      </td>
                    }
                    @if (items().length < max) {
                      <td class="add-col"></td>
                    }
                  </tr>
                }
              </tbody>
            }
          </table>
        </div>
        <p class="disclaimer">{{ disclaimer }}</p>
      }
    </div>
  `,
})
export class ComparePage {
  private readonly router = inject(Router);
  private readonly seo = inject(Seo);
  private readonly selection = inject(CompareSelection);

  /** ?v=slug-a,slug-b (withComponentInputBinding). */
  readonly v = input<string>();

  protected readonly max = COMPARE_MAX;
  protected readonly price = formatPrice;
  protected readonly disclaimer = REGULATORY_DISCLAIMER;
  protected readonly onlyDifferences = signal(false);
  protected readonly slugs = computed(() => parseSlugs(this.v()));

  protected readonly products = httpResource<ProductDetailView[]>(() =>
    this.slugs().length ? compareUrl(this.slugs()) : undefined,
  );
  protected readonly items = computed(() => this.products.value() ?? []);
  protected readonly columns = computed(
    () => this.items().length + (this.items().length < COMPARE_MAX ? 1 : 0),
  );

  private readonly sections = computed<Section[]>(() => {
    const items = this.items();
    const specs = items.map((p) => specValuesFromView(p.specification));
    const row = (
      label: string,
      cells: string[],
      best: number[] = [],
      badge = false,
    ): Row => ({
      label,
      cells,
      best,
      badge,
      differs: new Set(cells).size > 1,
    });

    const summary: Section = {
      label: 'Resumo',
      rows: [
        row(
          'Categoria',
          items.map((p) => CATEGORY_LABELS[p.category]),
        ),
        row(
          'Habilitação',
          items.map((p) =>
            p.regulatoryClass ? REGULATORY_INFO[p.regulatoryClass].badge : '—',
          ),
          [],
          true,
        ),
        row(
          'Enquadramento (Res. 996)',
          items.map((p) =>
            p.regulatoryClass ? REGULATORY_INFO[p.regulatoryClass].label : '—',
          ),
        ),
        row(
          'Placa e licenciamento',
          items.map((p) =>
            p.regulatoryClass
              ? REGULATORY_INFO[p.regulatoryClass].needsLicense
                ? 'Obrigatórios'
                : 'Não exigidos'
              : '—',
          ),
        ),
        row(
          'Ano',
          items.map((p) => (p.year ? String(p.year) : '—')),
        ),
        row(
          'Condição',
          items.map((p) => (p.condition === 'USED' ? 'Usado' : 'Novo')),
        ),
      ],
    };

    const groups = SPEC_GROUPS.map((group) => ({
      label: group.label,
      rows: SPEC_FIELDS.filter(
        (field) =>
          field.group === group.key &&
          specs.some((spec) => spec[field.key] !== undefined),
      ).map((field) => {
        const values = specs.map((spec) => spec[field.key]);
        return row(
          field.label,
          values.map((value) => formatSpecValue(field, value)),
          bestOf(field, values),
        );
      }),
    })).filter((group) => group.rows.length);

    return [summary, ...groups];
  });

  protected readonly visibleSections = computed(() =>
    this.onlyDifferences()
      ? this.sections()
          .map((s) => ({ ...s, rows: s.rows.filter((r) => r.differs) }))
          .filter((s) => s.rows.length)
      : this.sections(),
  );

  constructor() {
    this.seo.set({
      title: 'Comparar veículos',
      path: '/comparar',
      noindex: true,
    });
    // Quem abre um link de comparação passa a ter esses veículos na barra.
    effect(() => {
      const items = this.products.value();
      if (!items?.length) return;
      this.selection.replace(
        items.map((p) => ({
          slug: p.slug,
          name: p.name,
          coverUrl: p.images[0]?.url ?? null,
        })),
      );
    });
  }

  protected remove(slug: string): void {
    const v = this.slugs().filter((s) => s !== slug);
    this.selection.remove(slug);
    void this.router.navigate(['/comparar'], {
      queryParams: { v: v.length ? v.join(',') : null },
      replaceUrl: true,
    });
  }
}

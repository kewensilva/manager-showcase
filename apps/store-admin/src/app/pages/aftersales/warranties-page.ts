import {
  ChangeDetectionStrategy,
  Component,
  inject,
  resource,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { RouterLink } from '@angular/router';
import { errorMessage } from '@manager-showcase/admin/auth';
import { AftersalesApi, WarrantyRow } from '../../core/aftersales-api';
import {
  CLAIM_STATUS,
  WARRANTY_KIND,
  day,
  daysUntil,
} from './aftersales-labels';

type Filter = 'active' | 'expiring' | 'expired';

/** Garantias vigentes, vencendo e vencidas, com os acionamentos. */
@Component({
  selector: 'sa-warranties-page',
  imports: [
    FormsModule,
    RouterLink,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatPaginatorModule,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .search {
      width: min(420px, 100%);
    }
    a {
      color: inherit;
    }
  `,
  template: `
    <section class="page">
      <header class="page-header"><h1>Garantias</h1></header>

      <div class="tabs" role="tablist">
        @for (f of filters; track f.value) {
          <button
            type="button"
            [class.active]="filter() === f.value"
            (click)="filter.set(f.value); page.set(0)"
          >
            {{ f.label }}
          </button>
        }
      </div>
      <mat-form-field class="search">
        <mat-label>Buscar por cliente, veículo ou chassi</mat-label>
        <input
          matInput
          [ngModel]="search()"
          (ngModelChange)="onSearch($event)"
        />
      </mat-form-field>

      @if (list.error()) {
        <p class="panel">{{ message(list.error()) }}</p>
      } @else {
        <div class="panel">
          @for (w of list.value()?.items ?? []; track w.id) {
            <div class="row-item">
              <div class="row-main">
                <span>
                  <strong>{{ kinds[w.kind] }}</strong> ·
                  <a [routerLink]="['/vendas', w.sale.id]">{{
                    w.sale.vehicleName
                  }}</a>
                  ·
                  <a [routerLink]="['/clientes', w.sale.customer.id]">{{
                    w.sale.customer.name
                  }}</a>
                </span>
                <span class="sub"
                  >{{ day(w.startsAt) }} a {{ day(w.endsAt) }} ·
                  {{ remaining(w) }}</span
                >
                @for (c of w.claims; track c.id) {
                  <span class="sub">
                    <span [class]="'chip ' + claims[c.status].tone">{{
                      claims[c.status].label
                    }}</span>
                    {{ c.description }}
                  </span>
                }
              </div>
              <div class="row-actions">
                <a mat-stroked-button [routerLink]="['/vendas', w.sale.id]"
                  >Acionar ou ver</a
                >
              </div>
            </div>
          } @empty {
            <p class="muted">Nenhuma garantia neste filtro.</p>
          }
          <mat-paginator
            [length]="list.value()?.total ?? 0"
            [pageIndex]="page()"
            [pageSize]="20"
            [hidePageSize]="true"
            (page)="onPage($event)"
          />
        </div>
      }
    </section>
  `,
})
export class WarrantiesPage {
  private readonly api = inject(AftersalesApi);
  private searchTimer?: ReturnType<typeof setTimeout>;

  protected readonly filters: { value: Filter; label: string }[] = [
    { value: 'active', label: 'Vigentes' },
    { value: 'expiring', label: 'Vencem em 30 dias' },
    { value: 'expired', label: 'Vencidas' },
  ];
  protected readonly kinds = WARRANTY_KIND;
  protected readonly claims = CLAIM_STATUS;
  protected readonly day = day;
  protected readonly filter = signal<Filter>('active');
  protected readonly search = signal('');
  protected readonly page = signal(0);

  protected readonly list = resource({
    params: () => ({
      filter: this.filter(),
      search: this.search(),
      page: this.page() + 1,
      pageSize: 20,
    }),
    loader: ({ params }) => this.api.warranties(params),
  });

  protected remaining(w: WarrantyRow): string {
    const days = daysUntil(w.endsAt) ?? 0;
    return days < 0
      ? `venceu há ${-days} dias`
      : days === 0
        ? 'vence hoje'
        : `faltam ${days} dias`;
  }

  protected onSearch(value: string): void {
    clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => {
      this.search.set(value);
      this.page.set(0);
    }, 300);
  }

  protected onPage(event: PageEvent): void {
    this.page.set(event.pageIndex);
  }

  protected readonly message = (error: unknown) => errorMessage(error);
}

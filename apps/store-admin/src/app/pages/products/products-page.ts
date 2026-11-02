import { CurrencyPipe, DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  inject,
  input,
  linkedSignal,
  resource,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { RouterLink } from '@angular/router';
import { errorMessage } from '@manager-showcase/admin/auth';
import {
  CATEGORY_LABELS,
  STATUS_LABELS,
  StatusBadge,
} from '@manager-showcase/admin/ui';
import { ProductStatus } from '@manager-showcase/shared/contracts';
import { StoreApi } from '../../core/store-api';

@Component({
  selector: 'sa-products-page',
  imports: [
    CurrencyPipe,
    DatePipe,
    FormsModule,
    RouterLink,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatPaginatorModule,
    MatSelectModule,
    MatTableModule,
    StatusBadge,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .filters {
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
    }
    .filters mat-form-field {
      flex: 1 1 220px;
    }
    .product {
      display: flex;
      align-items: center;
      gap: 12px;
      color: inherit;
      text-decoration: none;
    }
    .product:hover strong {
      text-decoration: underline;
    }
    .thumb {
      flex: none;
      width: 56px;
      height: 42px;
      border-radius: 6px;
      object-fit: cover;
      background: var(--mat-sys-surface-container-high);
    }
    .sub {
      display: block;
      color: var(--mat-sys-on-surface-variant);
      font: var(--mat-sys-body-small);
    }
  `,
  template: `
    <section class="page">
      <header class="page-header">
        <h1>Veículos</h1>
        <a mat-flat-button routerLink="/produtos/novo">Novo veículo</a>
      </header>

      <div class="filters">
        <mat-form-field>
          <mat-label>Buscar por nome, marca ou modelo</mat-label>
          <input
            matInput
            [ngModel]="search()"
            (ngModelChange)="onSearch($event)"
          />
        </mat-form-field>
        <mat-form-field>
          <mat-label>Status</mat-label>
          <mat-select
            [value]="statusFilter()"
            (valueChange)="statusFilter.set($event); page.set(0)"
          >
            <mat-option value="">Todos (exceto arquivados)</mat-option>
            @for (s of statuses; track s) {
              <mat-option [value]="s">{{ labels[s].label }}</mat-option>
            }
          </mat-select>
        </mat-form-field>
      </div>

      @if (products.error()) {
        <p class="panel">{{ message(products.error()) }}</p>
      } @else {
        <div class="panel table-wrap">
          <table mat-table [dataSource]="products.value()?.items ?? []">
            <ng-container matColumnDef="name">
              <th mat-header-cell *matHeaderCellDef>Veículo</th>
              <td mat-cell *matCellDef="let p">
                <a class="product" [routerLink]="['/produtos', p.id]">
                  @if (p.coverUrl) {
                    <img
                      class="thumb"
                      [src]="p.coverUrl"
                      alt=""
                      loading="lazy"
                    />
                  } @else {
                    <span class="thumb"></span>
                  }
                  <span>
                    <strong>{{ p.name }}</strong>
                    <span class="sub"
                      >{{ categories[p.category] }} ·
                      {{ p.imagesCount }} foto(s)</span
                    >
                  </span>
                </a>
              </td>
            </ng-container>
            <ng-container matColumnDef="status">
              <th mat-header-cell *matHeaderCellDef>Status</th>
              <td mat-cell *matCellDef="let p">
                <ui-status kind="product" [value]="p.status" />
              </td>
            </ng-container>
            <ng-container matColumnDef="price">
              <th mat-header-cell *matHeaderCellDef>Preço</th>
              <td mat-cell *matCellDef="let p">
                {{
                  p.price !== null
                    ? (+p.price | currency: 'BRL' : 'symbol' : '1.0-0')
                    : 'Sob consulta'
                }}
              </td>
            </ng-container>
            <ng-container matColumnDef="leads">
              <th mat-header-cell *matHeaderCellDef>Contatos</th>
              <td mat-cell *matCellDef="let p">{{ p.leadsCount }}</td>
            </ng-container>
            <ng-container matColumnDef="updated">
              <th mat-header-cell *matHeaderCellDef>Atualizado</th>
              <td mat-cell *matCellDef="let p">
                {{ p.updatedAt | date: 'dd/MM/yyyy' }}
              </td>
            </ng-container>
            <tr mat-header-row *matHeaderRowDef="columns"></tr>
            <tr mat-row *matRowDef="let row; columns: columns"></tr>
          </table>
          @if (products.value()?.items?.length === 0) {
            <p class="empty">
              Nenhum veículo aqui.
              <a routerLink="/produtos/novo">Cadastre o primeiro</a>.
            </p>
          }
          <mat-paginator
            [length]="products.value()?.total ?? 0"
            [pageIndex]="page()"
            [pageSize]="pageSize()"
            [pageSizeOptions]="[10, 20, 50]"
            (page)="onPage($event)"
          />
        </div>
      }
    </section>
  `,
})
export class ProductsPage {
  private readonly api = inject(StoreApi);
  private searchTimer?: ReturnType<typeof setTimeout>;

  /** Filtro inicial vindo da URL (?status=DRAFT). */
  readonly status = input<string>('');

  protected readonly statuses = Object.values(ProductStatus);
  protected readonly labels = STATUS_LABELS.product;
  protected readonly categories = CATEGORY_LABELS;
  protected readonly columns = ['name', 'status', 'price', 'leads', 'updated'];

  protected readonly statusFilter = linkedSignal(() => this.status() ?? '');
  protected readonly search = signal('');
  protected readonly page = signal(0);
  protected readonly pageSize = signal(20);

  protected readonly products = resource({
    params: () => ({
      status: this.statusFilter(),
      search: this.search(),
      page: this.page() + 1,
      pageSize: this.pageSize(),
    }),
    loader: ({ params }) => this.api.products(params),
  });

  protected onSearch(value: string): void {
    clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => {
      this.search.set(value);
      this.page.set(0);
    }, 300);
  }

  protected onPage(event: PageEvent): void {
    this.page.set(event.pageIndex);
    this.pageSize.set(event.pageSize);
  }

  protected readonly message = (error: unknown) => errorMessage(error);
}

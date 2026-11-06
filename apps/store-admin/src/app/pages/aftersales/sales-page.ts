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
import { MatTableModule } from '@angular/material/table';
import { RouterLink } from '@angular/router';
import { errorMessage } from '@manager-showcase/admin/auth';
import { AftersalesApi, Sale } from '../../core/aftersales-api';
import { day, money } from './aftersales-labels';

/** Vendas registradas: a porta de entrada do pós-venda. */
@Component({
  selector: 'sa-sales-page',
  imports: [
    FormsModule,
    RouterLink,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatPaginatorModule,
    MatTableModule,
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
      <header class="page-header">
        <h1>Vendas</h1>
        <a mat-flat-button routerLink="/vendas/nova">Registrar venda</a>
      </header>

      <mat-form-field class="search">
        <mat-label>Buscar por cliente, veículo, chassi ou placa</mat-label>
        <input
          matInput
          [ngModel]="search()"
          (ngModelChange)="onSearch($event)"
        />
      </mat-form-field>

      @if (sales.error()) {
        <p class="panel">{{ message(sales.error()) }}</p>
      } @else {
        <div class="panel table-wrap">
          <table mat-table [dataSource]="sales.value()?.items ?? []">
            <ng-container matColumnDef="vehicle">
              <th mat-header-cell *matHeaderCellDef>Veículo</th>
              <td mat-cell *matCellDef="let s">
                <a [routerLink]="['/vendas', s.id]"
                  ><strong>{{ s.vehicleName }}</strong></a
                >
                <div class="sub">
                  {{ details(s) }}
                </div>
              </td>
            </ng-container>
            <ng-container matColumnDef="customer">
              <th mat-header-cell *matHeaderCellDef>Cliente</th>
              <td mat-cell *matCellDef="let s">
                <a [routerLink]="['/clientes', s.customer.id]">{{
                  s.customer.name
                }}</a>
              </td>
            </ng-container>
            <ng-container matColumnDef="date">
              <th mat-header-cell *matHeaderCellDef>Data</th>
              <td mat-cell *matCellDef="let s">{{ day(s.soldAt) }}</td>
            </ng-container>
            <ng-container matColumnDef="total">
              <th mat-header-cell *matHeaderCellDef>Valor</th>
              <td mat-cell *matCellDef="let s">{{ money(s.total) }}</td>
            </ng-container>
            <tr mat-header-row *matHeaderRowDef="columns"></tr>
            <tr mat-row *matRowDef="let row; columns: columns"></tr>
          </table>
          @if (sales.value()?.items?.length === 0) {
            <p class="empty">
              Nenhuma venda registrada. Em Contatos, use "Registrar venda" num
              orçamento fechado.
            </p>
          }
          <mat-paginator
            [length]="sales.value()?.total ?? 0"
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
export class SalesPage {
  private readonly api = inject(AftersalesApi);
  private searchTimer?: ReturnType<typeof setTimeout>;

  protected readonly columns = ['vehicle', 'customer', 'date', 'total'];
  protected readonly day = day;
  protected readonly money = money;
  protected readonly search = signal('');
  protected readonly page = signal(0);

  protected readonly sales = resource({
    params: () => ({
      search: this.search(),
      page: this.page() + 1,
      pageSize: 20,
    }),
    loader: ({ params }) => this.api.sales(params),
  });

  protected details(s: Sale): string {
    return [s.colorName, s.plate, s.vin].filter(Boolean).join(' · ');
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

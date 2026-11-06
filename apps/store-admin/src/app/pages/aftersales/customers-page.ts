import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  inject,
  resource,
  signal,
} from '@angular/core';
import { FormsModule, NonNullableFormBuilder } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatTableModule } from '@angular/material/table';
import { Router, RouterLink } from '@angular/router';
import { errorMessage } from '@manager-showcase/admin/auth';
import { Notify } from '@manager-showcase/admin/ui';
import { AftersalesApi } from '../../core/aftersales-api';
import { cpf, phone } from './aftersales-labels';
import {
  CustomerFields,
  customerGroup,
  customerInput,
} from './customer-fields';

/** Clientes da loja: quem comprou, com atalho para a ficha completa. */
@Component({
  selector: 'sa-customers-page',
  imports: [
    DatePipe,
    FormsModule,
    RouterLink,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatPaginatorModule,
    MatTableModule,
    CustomerFields,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .search {
      width: min(420px, 100%);
    }
    a.name {
      color: inherit;
      font-weight: 600;
    }
    .actions {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
    }
  `,
  template: `
    <section class="page">
      <header class="page-header">
        <h1>Clientes</h1>
        <div class="actions">
          <a mat-stroked-button routerLink="/vendas/nova">Registrar venda</a>
          <button
            mat-flat-button
            type="button"
            (click)="creating.set(!creating())"
          >
            {{ creating() ? 'Fechar' : 'Novo cliente' }}
          </button>
        </div>
      </header>

      @if (creating()) {
        <form class="panel" (ngSubmit)="create()">
          <h2>Novo cliente</h2>
          <sa-customer-fields [group]="form" />
          <div class="actions">
            <button mat-flat-button type="submit" [disabled]="busy()">
              {{ busy() ? 'Salvando…' : 'Salvar cliente' }}
            </button>
          </div>
        </form>
      }

      <mat-form-field class="search">
        <mat-label>Buscar por nome, CPF, telefone ou e-mail</mat-label>
        <input
          matInput
          [ngModel]="search()"
          (ngModelChange)="onSearch($event)"
        />
      </mat-form-field>

      @if (customers.error()) {
        <p class="panel">{{ message(customers.error()) }}</p>
      } @else {
        <div class="panel table-wrap">
          <table mat-table [dataSource]="customers.value()?.items ?? []">
            <ng-container matColumnDef="name">
              <th mat-header-cell *matHeaderCellDef>Cliente</th>
              <td mat-cell *matCellDef="let c">
                <a class="name" [routerLink]="['/clientes', c.id]">{{
                  c.name
                }}</a>
                <div class="sub">CPF {{ cpf(c.document) }}</div>
              </td>
            </ng-container>
            <ng-container matColumnDef="contact">
              <th mat-header-cell *matHeaderCellDef>Contato</th>
              <td mat-cell *matCellDef="let c">
                {{ phone(c.phone) ?? '—' }}
                <div class="sub">{{ c.email ?? '' }}</div>
              </td>
            </ng-container>
            <ng-container matColumnDef="last">
              <th mat-header-cell *matHeaderCellDef>Última compra</th>
              <td mat-cell *matCellDef="let c">
                @if (c.sales[0]; as s) {
                  {{ s.vehicleName }}
                  <div class="sub">
                    {{ s.soldAt | date: 'dd/MM/yyyy' : 'UTC' }}
                  </div>
                } @else {
                  —
                }
              </td>
            </ng-container>
            <ng-container matColumnDef="counts">
              <th mat-header-cell *matHeaderCellDef>Compras / OS</th>
              <td mat-cell *matCellDef="let c">
                {{ c._count.sales }} / {{ c._count.serviceOrders }}
              </td>
            </ng-container>
            <tr mat-header-row *matHeaderRowDef="columns"></tr>
            <tr mat-row *matRowDef="let row; columns: columns"></tr>
          </table>
          @if (customers.value()?.items?.length === 0) {
            <p class="empty">
              Nenhum cliente ainda. Eles aparecem aqui ao registrar uma venda.
            </p>
          }
          <mat-paginator
            [length]="customers.value()?.total ?? 0"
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
export class CustomersPage {
  private readonly api = inject(AftersalesApi);
  private readonly notify = inject(Notify);
  private readonly router = inject(Router);
  private searchTimer?: ReturnType<typeof setTimeout>;

  protected readonly columns = ['name', 'contact', 'last', 'counts'];
  protected readonly cpf = cpf;
  protected readonly phone = phone;
  protected readonly search = signal('');
  protected readonly page = signal(0);
  protected readonly creating = signal(false);
  protected readonly busy = signal(false);
  protected readonly form = customerGroup(inject(NonNullableFormBuilder));

  protected readonly customers = resource({
    params: () => ({
      search: this.search(),
      page: this.page() + 1,
      pageSize: 20,
    }),
    loader: ({ params }) => this.api.customers(params),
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
  }

  protected async create(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.notify.error(null, 'Revise os campos e o aceite do cliente.');
      return;
    }
    this.busy.set(true);
    try {
      const customer = await this.api.createCustomer(customerInput(this.form));
      this.notify.success('Cliente cadastrado');
      await this.router.navigate(['/clientes', customer.id]);
    } catch (error) {
      this.notify.error(error);
    } finally {
      this.busy.set(false);
    }
  }

  protected readonly message = (error: unknown) => errorMessage(error);
}

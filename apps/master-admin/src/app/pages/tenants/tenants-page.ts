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
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { RouterLink } from '@angular/router';
import { errorMessage } from '@manager-showcase/admin/auth';
import { TenantStatus } from '@manager-showcase/shared/contracts';
import { AdminApi } from '../../core/admin-api';
import { STATUS_LABELS } from '../../shared/labels';
import { StatusBadge } from '../../shared/status-badge';

@Component({
  selector: 'ma-tenants-page',
  imports: [
    FormsModule,
    RouterLink,
    MatTableModule,
    MatPaginatorModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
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
    a.name {
      color: inherit;
      font-weight: 500;
      text-decoration: none;
    }
    a.name:hover {
      text-decoration: underline;
    }
    .host {
      display: block;
      color: var(--mat-sys-on-surface-variant);
      font: var(--mat-sys-body-small);
    }
  `,
  template: `
    <section class="page">
      <header class="page-header">
        <h1>Lojas</h1>
        <a mat-flat-button routerLink="/lojas/nova">Nova loja</a>
      </header>

      <div class="filters">
        <mat-form-field>
          <mat-label>Buscar por nome, slug ou domínio</mat-label>
          <input
            matInput
            [ngModel]="search()"
            (ngModelChange)="onSearch($event)"
          />
        </mat-form-field>
        <mat-form-field>
          <mat-label>Status</mat-label>
          <mat-select
            [ngModel]="status()"
            (ngModelChange)="status.set($event); page.set(0)"
          >
            <mat-option [value]="''">Todos</mat-option>
            @for (s of statuses; track s) {
              <mat-option [value]="s">{{ labels[s].label }}</mat-option>
            }
          </mat-select>
        </mat-form-field>
      </div>

      @if (tenants.error()) {
        <p class="panel">{{ message(tenants.error()) }}</p>
      } @else {
        <div class="panel table-wrap">
          <table mat-table [dataSource]="tenants.value()?.items ?? []">
            <ng-container matColumnDef="name">
              <th mat-header-cell *matHeaderCellDef>Loja</th>
              <td mat-cell *matCellDef="let t">
                <a class="name" [routerLink]="['/lojas', t.id]">{{ t.name }}</a>
                <span class="host">{{ t.primaryHostname }}</span>
              </td>
            </ng-container>
            <ng-container matColumnDef="status">
              <th mat-header-cell *matHeaderCellDef>Status</th>
              <td mat-cell *matCellDef="let t">
                <ma-status kind="tenant" [value]="t.status" />
              </td>
            </ng-container>
            <ng-container matColumnDef="storefront">
              <th mat-header-cell *matHeaderCellDef>Vitrine</th>
              <td mat-cell *matCellDef="let t">
                <ma-status kind="storefront" [value]="t.storefrontStatus" />
              </td>
            </ng-container>
            <ng-container matColumnDef="template">
              <th mat-header-cell *matHeaderCellDef>Template</th>
              <td mat-cell *matCellDef="let t">
                {{
                  t.template ? t.template.name + ' v' + t.template.version : '—'
                }}
              </td>
            </ng-container>
            <ng-container matColumnDef="counts">
              <th mat-header-cell *matHeaderCellDef>Produtos · Leads</th>
              <td mat-cell *matCellDef="let t">
                {{ t.counts.products }} · {{ t.counts.leads }}
              </td>
            </ng-container>
            <tr mat-header-row *matHeaderRowDef="columns"></tr>
            <tr mat-row *matRowDef="let row; columns: columns"></tr>
          </table>
          @if (tenants.value()?.items?.length === 0) {
            <p class="empty">Nenhuma loja encontrada.</p>
          }
          <mat-paginator
            [length]="tenants.value()?.total ?? 0"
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
export class TenantsPage {
  private readonly api = inject(AdminApi);
  private searchTimer?: ReturnType<typeof setTimeout>;

  protected readonly statuses = Object.values(TenantStatus);
  protected readonly labels = STATUS_LABELS.tenant;
  protected readonly columns = [
    'name',
    'status',
    'storefront',
    'template',
    'counts',
  ];

  protected readonly search = signal('');
  protected readonly status = signal('');
  protected readonly page = signal(0);
  protected readonly pageSize = signal(20);

  protected readonly tenants = resource({
    params: () => ({
      search: this.search(),
      status: this.status(),
      page: this.page() + 1,
      pageSize: this.pageSize(),
    }),
    loader: ({ params }) => this.api.tenants(params),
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

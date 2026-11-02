import { DatePipe, JsonPipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  inject,
  resource,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { RouterLink } from '@angular/router';
import { errorMessage } from '@manager-showcase/admin/auth';
import { AdminApi } from '../../core/admin-api';
import { AUDIT_ACTIONS, auditLabel } from '@manager-showcase/admin/ui';

@Component({
  selector: 'ma-audit-page',
  imports: [
    DatePipe,
    JsonPipe,
    FormsModule,
    RouterLink,
    MatTableModule,
    MatPaginatorModule,
    MatFormFieldModule,
    MatSelectModule,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    mat-form-field {
      width: min(320px, 100%);
    }
    details summary {
      cursor: pointer;
      color: var(--mat-sys-primary);
    }
    pre {
      max-width: 360px;
      margin: 4px 0 0;
      white-space: pre-wrap;
      font-size: 12px;
    }
    a {
      color: inherit;
    }
  `,
  template: `
    <section class="page">
      <header class="page-header"><h1>Auditoria</h1></header>

      <mat-form-field>
        <mat-label>Ação</mat-label>
        <mat-select
          [ngModel]="action()"
          (ngModelChange)="action.set($event); page.set(0)"
        >
          <mat-option [value]="''">Todas</mat-option>
          @for (a of actions; track a[0]) {
            <mat-option [value]="a[0]">{{ a[1] }}</mat-option>
          }
        </mat-select>
      </mat-form-field>

      @if (logs.error()) {
        <p class="panel">{{ message(logs.error()) }}</p>
      } @else {
        <div class="panel table-wrap">
          <table mat-table [dataSource]="logs.value()?.items ?? []">
            <ng-container matColumnDef="date">
              <th mat-header-cell *matHeaderCellDef>Data</th>
              <td mat-cell *matCellDef="let e">
                {{ e.createdAt | date: 'dd/MM/yyyy HH:mm:ss' }}
              </td>
            </ng-container>
            <ng-container matColumnDef="action">
              <th mat-header-cell *matHeaderCellDef>Ação</th>
              <td mat-cell *matCellDef="let e">{{ label(e.action) }}</td>
            </ng-container>
            <ng-container matColumnDef="tenant">
              <th mat-header-cell *matHeaderCellDef>Loja</th>
              <td mat-cell *matCellDef="let e">
                @if (e.tenant) {
                  <a [routerLink]="['/lojas', e.tenant.id]">{{
                    e.tenant.name
                  }}</a>
                } @else {
                  —
                }
              </td>
            </ng-container>
            <ng-container matColumnDef="actor">
              <th mat-header-cell *matHeaderCellDef>Autor</th>
              <td mat-cell *matCellDef="let e">
                {{ e.actor?.email ?? 'Sistema' }}
              </td>
            </ng-container>
            <ng-container matColumnDef="details">
              <th mat-header-cell *matHeaderCellDef>Detalhes</th>
              <td mat-cell *matCellDef="let e">
                <details>
                  <summary>Ver</summary>
                  <pre>{{
                    {
                      entidade: e.entityType,
                      id: e.entityId,
                      ip: e.ip,
                      dados: e.metadata,
                    } | json
                  }}</pre>
                </details>
              </td>
            </ng-container>
            <tr mat-header-row *matHeaderRowDef="columns"></tr>
            <tr mat-row *matRowDef="let row; columns: columns"></tr>
          </table>
          <mat-paginator
            [length]="logs.value()?.total ?? 0"
            [pageIndex]="page()"
            [pageSize]="pageSize()"
            [pageSizeOptions]="[20, 50, 100]"
            (page)="onPage($event)"
          />
        </div>
      }
    </section>
  `,
})
export class AuditPage {
  private readonly api = inject(AdminApi);

  protected readonly actions = Object.entries(AUDIT_ACTIONS);
  protected readonly columns = ['date', 'action', 'tenant', 'actor', 'details'];
  protected readonly label = auditLabel;
  protected readonly action = signal('');
  protected readonly page = signal(0);
  protected readonly pageSize = signal(20);

  protected readonly logs = resource({
    params: () => ({
      action: this.action(),
      page: this.page() + 1,
      pageSize: this.pageSize(),
    }),
    loader: ({ params }) => this.api.auditLogs(params),
  });

  protected onPage(event: PageEvent): void {
    this.page.set(event.pageIndex);
    this.pageSize.set(event.pageSize);
  }

  protected readonly message = (error: unknown) => errorMessage(error);
}

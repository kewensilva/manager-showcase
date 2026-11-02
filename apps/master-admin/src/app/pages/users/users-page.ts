import { DatePipe } from '@angular/common';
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
import { AuthStore, errorMessage } from '@manager-showcase/admin/auth';
import { AdminApi, UserWithMemberships } from '../../core/admin-api';
import { ROLE_LABELS } from '../../shared/labels';
import { Notify } from '../../shared/notify';
import { StatusBadge } from '../../shared/status-badge';

@Component({
  selector: 'ma-users-page',
  imports: [
    DatePipe,
    FormsModule,
    RouterLink,
    MatTableModule,
    MatPaginatorModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    StatusBadge,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .invite {
      display: flex;
      flex-wrap: wrap;
      align-items: flex-start;
      gap: 12px;
    }
    .invite mat-form-field {
      flex: 1 1 260px;
    }
    .invite button {
      height: 56px;
    }
    .email {
      display: block;
      color: var(--mat-sys-on-surface-variant);
      font: var(--mat-sys-body-small);
    }
    .stores a {
      color: inherit;
    }
  `,
  template: `
    <section class="page">
      <header class="page-header"><h1>Usuários</h1></header>

      <div class="panel">
        <h2>Convidar Super Admin</h2>
        <form class="invite" (ngSubmit)="invite()">
          <mat-form-field>
            <mat-label>E-mail</mat-label>
            <input
              matInput
              type="email"
              name="email"
              [(ngModel)]="inviteEmail"
              required
            />
          </mat-form-field>
          <button
            mat-flat-button
            type="submit"
            [disabled]="busy() || !inviteEmail"
          >
            Enviar convite
          </button>
        </form>
      </div>

      <mat-form-field>
        <mat-label>Buscar por nome ou e-mail</mat-label>
        <input
          matInput
          [ngModel]="search()"
          (ngModelChange)="onSearch($event)"
        />
      </mat-form-field>

      @if (users.error()) {
        <p class="panel">{{ message(users.error()) }}</p>
      } @else {
        <div class="panel table-wrap">
          <table mat-table [dataSource]="users.value()?.items ?? []">
            <ng-container matColumnDef="name">
              <th mat-header-cell *matHeaderCellDef>Usuário</th>
              <td mat-cell *matCellDef="let u">
                {{ u.name }}
                <span class="email">{{ u.email }}</span>
              </td>
            </ng-container>
            <ng-container matColumnDef="access">
              <th mat-header-cell *matHeaderCellDef>Acesso</th>
              <td mat-cell *matCellDef="let u" class="stores">
                @if (u.platformRole) {
                  <strong>Super Admin</strong>
                }
                @for (m of u.memberships; track m.tenant.id; let last = $last) {
                  <a [routerLink]="['/lojas', m.tenant.id]">{{
                    m.tenant.name
                  }}</a>
                  <span class="muted"> ({{ roles[m.role] }})</span
                  >{{ last ? '' : ', ' }}
                }
              </td>
            </ng-container>
            <ng-container matColumnDef="status">
              <th mat-header-cell *matHeaderCellDef>Status</th>
              <td mat-cell *matCellDef="let u">
                <ma-status kind="user" [value]="u.status" />
              </td>
            </ng-container>
            <ng-container matColumnDef="lastLogin">
              <th mat-header-cell *matHeaderCellDef>Último acesso</th>
              <td mat-cell *matCellDef="let u">
                {{
                  u.lastLoginAt
                    ? (u.lastLoginAt | date: 'dd/MM/yyyy HH:mm')
                    : '—'
                }}
              </td>
            </ng-container>
            <ng-container matColumnDef="actions">
              <th mat-header-cell *matHeaderCellDef></th>
              <td mat-cell *matCellDef="let u">
                @if (u.id !== currentUserId()) {
                  @if (u.status === 'ACTIVE') {
                    <button
                      mat-button
                      type="button"
                      [disabled]="busy()"
                      (click)="setStatus(u, 'BLOCKED')"
                    >
                      Bloquear
                    </button>
                  } @else if (u.status === 'BLOCKED') {
                    <button
                      mat-button
                      type="button"
                      [disabled]="busy()"
                      (click)="setStatus(u, 'ACTIVE')"
                    >
                      Reativar
                    </button>
                  }
                }
              </td>
            </ng-container>
            <tr mat-header-row *matHeaderRowDef="columns"></tr>
            <tr mat-row *matRowDef="let row; columns: columns"></tr>
          </table>
          <mat-paginator
            [length]="users.value()?.total ?? 0"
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
export class UsersPage {
  private readonly api = inject(AdminApi);
  private readonly notify = inject(Notify);
  private searchTimer?: ReturnType<typeof setTimeout>;

  protected readonly roles = ROLE_LABELS;
  protected readonly columns = [
    'name',
    'access',
    'status',
    'lastLogin',
    'actions',
  ];
  protected readonly currentUserId = () => this.auth.user()?.id;
  private readonly auth = inject(AuthStore);

  protected readonly search = signal('');
  protected readonly page = signal(0);
  protected readonly pageSize = signal(20);
  protected readonly busy = signal(false);
  protected inviteEmail = '';

  protected readonly users = resource({
    params: () => ({
      search: this.search(),
      page: this.page() + 1,
      pageSize: this.pageSize(),
    }),
    loader: ({ params }) => this.api.users(params),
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

  protected async setStatus(
    user: UserWithMemberships,
    status: 'ACTIVE' | 'BLOCKED',
  ): Promise<void> {
    if (
      status === 'BLOCKED' &&
      !confirm(`Bloquear ${user.name}? As sessões abertas serão encerradas.`)
    ) {
      return;
    }
    this.busy.set(true);
    try {
      await this.api.updateUserStatus(user.id, status);
      this.notify.success(
        status === 'BLOCKED' ? 'Usuário bloqueado' : 'Usuário reativado',
      );
      this.users.reload();
    } catch (error) {
      this.notify.error(error);
    } finally {
      this.busy.set(false);
    }
  }

  protected async invite(): Promise<void> {
    this.busy.set(true);
    try {
      await this.api.invitePlatformAdmin(this.inviteEmail);
      this.notify.success(`Convite enviado para ${this.inviteEmail}`);
      this.inviteEmail = '';
    } catch (error) {
      this.notify.error(error);
    } finally {
      this.busy.set(false);
    }
  }

  protected readonly message = (error: unknown) => errorMessage(error);
}

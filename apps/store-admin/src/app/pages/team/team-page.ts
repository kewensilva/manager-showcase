import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  inject,
  resource,
  signal,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { AuthStore, errorMessage } from '@manager-showcase/admin/auth';
import {
  InviteForm,
  Notify,
  ROLE_LABELS,
  StatusBadge,
} from '@manager-showcase/admin/ui';
import type { MembershipRole } from '@manager-showcase/shared/contracts';
import { StoreApi } from '../../core/store-api';

/** Equipe da loja (só administradores). */
@Component({
  selector: 'sa-team-page',
  imports: [
    DatePipe,
    MatButtonModule,
    MatFormFieldModule,
    MatSelectModule,
    InviteForm,
    StatusBadge,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 10px 0;
      border-bottom: 1px solid var(--mat-sys-outline-variant);
    }
    .row:last-child {
      border-bottom: 0;
    }
    .who {
      display: grid;
    }
    .who span {
      color: var(--mat-sys-on-surface-variant);
      font: var(--mat-sys-body-small);
    }
    .controls {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px;
    }
    .role {
      width: 170px;
    }
  `,
  template: `
    <section class="page">
      <header class="page-header"><h1>Equipe</h1></header>
      <p class="muted">
        Administradores gerenciam tudo na loja. Operadores cuidam de veículos e
        contatos, sem acesso aos dados da loja e à equipe.
      </p>

      <div class="panel">
        <h2>Convidar</h2>
        <ui-invite-form
          [send]="invite"
          defaultRole="STORE_OPERATOR"
          (invited)="team.reload()"
        />
      </div>

      @if (team.error()) {
        <p class="panel">{{ message(team.error()) }}</p>
      } @else if (team.value(); as t) {
        <div class="panel">
          <h2>Membros</h2>
          @for (m of t.members; track m.user.id) {
            <div class="row">
              <div class="who">
                <strong
                  >{{ m.user.name
                  }}{{ m.user.id === me() ? ' (você)' : '' }}</strong
                >
                <span
                  >{{ m.user.email }} · último acesso
                  {{
                    m.user.lastLoginAt
                      ? (m.user.lastLoginAt | date: 'dd/MM/yyyy')
                      : 'nunca'
                  }}</span
                >
              </div>
              <div class="controls">
                <ui-status kind="user" [value]="m.user.status" />
                <mat-form-field class="role" subscriptSizing="dynamic">
                  <mat-label>Papel</mat-label>
                  <mat-select
                    [value]="m.role"
                    [disabled]="busy()"
                    (valueChange)="changeRole(m.user.id, $event)"
                  >
                    <mat-option value="STORE_ADMIN">Administrador</mat-option>
                    <mat-option value="STORE_OPERATOR">Operador</mat-option>
                  </mat-select>
                </mat-form-field>
                @if (m.user.id !== me()) {
                  <button
                    mat-button
                    type="button"
                    [disabled]="busy()"
                    (click)="remove(m.user.id, m.user.name)"
                  >
                    Remover
                  </button>
                }
              </div>
            </div>
          }
        </div>

        @if (t.invites.length) {
          <div class="panel">
            <h2>Convites pendentes</h2>
            @for (i of t.invites; track i.id) {
              <div class="row">
                <span
                  >{{ i.email }}
                  <span class="muted"
                    >· {{ roles[i.role] }} · expira
                    {{ i.expiresAt | date: 'dd/MM HH:mm' }}</span
                  ></span
                >
                <button
                  mat-button
                  type="button"
                  [disabled]="busy()"
                  (click)="revoke(i.id)"
                >
                  Revogar
                </button>
              </div>
            }
          </div>
        }
      } @else {
        <p class="muted">Carregando…</p>
      }
    </section>
  `,
})
export class TeamPage {
  private readonly api = inject(StoreApi);
  private readonly notify = inject(Notify);
  private readonly auth = inject(AuthStore);

  protected readonly roles = ROLE_LABELS;
  protected readonly busy = signal(false);
  protected readonly me = () => this.auth.user()?.id;
  protected readonly team = resource({ loader: () => this.api.team() });
  protected readonly invite = (email: string, role: MembershipRole) =>
    this.api.invite(email, role);

  private async run(
    action: () => Promise<unknown>,
    success: string,
  ): Promise<void> {
    this.busy.set(true);
    try {
      await action();
      this.notify.success(success);
    } catch (error) {
      this.notify.error(error);
    } finally {
      this.busy.set(false);
      this.team.reload();
    }
  }

  protected changeRole(userId: string, role: MembershipRole): Promise<void> {
    return this.run(
      () => this.api.updateRole(userId, role),
      'Papel atualizado',
    );
  }

  protected async remove(userId: string, name: string): Promise<void> {
    if (!confirm(`Remover ${name} da equipe? O acesso é cortado na hora.`))
      return;
    await this.run(() => this.api.removeMember(userId), 'Membro removido');
  }

  protected revoke(inviteId: string): Promise<void> {
    return this.run(() => this.api.revokeInvite(inviteId), 'Convite revogado');
  }

  protected readonly message = (error: unknown) => errorMessage(error);
}

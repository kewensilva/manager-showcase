import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  inject,
  resource,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { errorMessage } from '@manager-showcase/admin/auth';
import { AdminApi } from '../../core/admin-api';
import { auditLabel } from '@manager-showcase/admin/ui';

@Component({
  selector: 'ma-dashboard-page',
  imports: [DatePipe, RouterLink, MatButtonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .stats {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
      gap: 12px;
    }
    .stat {
      padding: 16px;
      border-radius: 12px;
      background: var(--mat-sys-surface-container);
    }
    .stat strong {
      display: block;
      font: var(--mat-sys-headline-medium);
    }
    .stat span {
      color: var(--mat-sys-on-surface-variant);
      font: var(--mat-sys-label-large);
    }
    ul {
      list-style: none;
      margin: 0;
      padding: 0;
    }
    li {
      display: flex;
      flex-wrap: wrap;
      gap: 4px 12px;
      padding: 10px 0;
      border-bottom: 1px solid var(--mat-sys-outline-variant);
    }
    li:last-child {
      border-bottom: 0;
    }
    time {
      color: var(--mat-sys-on-surface-variant);
      min-width: 120px;
    }
  `,
  template: `
    <section class="page">
      <header class="page-header">
        <h1>Dashboard</h1>
        <a mat-flat-button routerLink="/lojas/nova">Nova loja</a>
      </header>

      @if (data.error()) {
        <p class="panel">{{ message(data.error()) }}</p>
      } @else if (data.value(); as d) {
        <div class="stats">
          <div class="stat">
            <strong>{{ d.tenants.ACTIVE }}</strong
            ><span>Lojas ativas</span>
          </div>
          <div class="stat">
            <strong>{{ d.tenants.PENDING }}</strong
            ><span>Lojas pendentes</span>
          </div>
          <div class="stat">
            <strong>{{ d.tenants.SUSPENDED }}</strong
            ><span>Lojas suspensas</span>
          </div>
          <div class="stat">
            <strong>{{ d.publishedStorefronts }}</strong
            ><span>Vitrines publicadas</span>
          </div>
          <div class="stat">
            <strong>{{ d.activeProducts }}</strong
            ><span>Produtos ativos</span>
          </div>
          <div class="stat">
            <strong>{{ d.leadsLast30Days }}</strong
            ><span>Leads em 30 dias</span>
          </div>
        </div>

        <div class="panel">
          <h2>Atividade recente</h2>
          @if (d.recentActivity.length === 0) {
            <p class="empty">Nenhuma atividade registrada.</p>
          } @else {
            <ul>
              @for (entry of d.recentActivity; track entry.id) {
                <li>
                  <time>{{ entry.createdAt | date: 'dd/MM HH:mm' }}</time>
                  <span>{{ label(entry.action) }}</span>
                  @if (entry.tenant) {
                    <span class="muted">· {{ entry.tenant.name }}</span>
                  }
                  @if (entry.actor) {
                    <span class="muted">· {{ entry.actor.name }}</span>
                  }
                </li>
              }
            </ul>
          }
        </div>
      } @else {
        <p class="muted">Carregando…</p>
      }
    </section>
  `,
})
export class DashboardPage {
  private readonly api = inject(AdminApi);
  protected readonly data = resource({ loader: () => this.api.dashboard() });
  protected readonly label = auditLabel;
  protected readonly message = (error: unknown) => errorMessage(error);
}

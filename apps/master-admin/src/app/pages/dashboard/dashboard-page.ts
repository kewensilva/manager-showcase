import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  inject,
  resource,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { errorMessage } from '@manager-showcase/admin/auth';
import { AdminApi } from '../../core/admin-api';
import { auditLabel } from '@manager-showcase/admin/ui';

@Component({
  selector: 'ma-dashboard-page',
  imports: [DatePipe, RouterLink, MatButtonModule, MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    ul {
      list-style: none;
      margin: 0;
      padding: 0;
    }
    li {
      display: grid;
      grid-template-columns: 92px minmax(0, 1fr);
      gap: 2px 16px;
      padding: 10px 0;
      border-bottom: 1px solid var(--sa-border);
    }
    li:last-child {
      border-bottom: 0;
    }
    time {
      color: var(--sa-text-soft);
      font-size: 13px;
      font-variant-numeric: tabular-nums;
    }
    .what {
      font-weight: 500;
    }
    .where {
      grid-column: 2;
      color: var(--sa-text-soft);
      font-size: 13px;
    }
  `,
  template: `
    <section class="page">
      <header class="page-header">
        <div>
          <h1>Visão geral</h1>
          <p class="muted">Lojas, vitrines e atividade da plataforma</p>
        </div>
        <a mat-flat-button routerLink="/lojas/nova">
          <mat-icon fontSet="material-symbols-outlined">add</mat-icon>
          Nova loja
        </a>
      </header>

      @if (data.error()) {
        <p class="panel">{{ message(data.error()) }}</p>
      } @else if (data.value(); as d) {
        <div class="metrics">
          <a class="metric" routerLink="/lojas">
            <span class="label"
              ><mat-icon fontSet="material-symbols-outlined"
                >storefront</mat-icon
              >Lojas ativas</span
            >
            <strong>{{ d.tenants.ACTIVE }}</strong>
          </a>
          <a class="metric" routerLink="/lojas">
            <span class="label"
              ><mat-icon fontSet="material-symbols-outlined"
                >hourglass_empty</mat-icon
              >Lojas pendentes</span
            >
            <strong>{{ d.tenants.PENDING }}</strong>
          </a>
          <a class="metric" routerLink="/lojas">
            <span class="label"
              ><mat-icon fontSet="material-symbols-outlined">block</mat-icon
              >Lojas suspensas</span
            >
            <strong>{{ d.tenants.SUSPENDED }}</strong>
          </a>
          <div class="metric">
            <span class="label"
              ><mat-icon fontSet="material-symbols-outlined">public</mat-icon
              >Vitrines publicadas</span
            >
            <strong>{{ d.publishedStorefronts }}</strong>
          </div>
          <div class="metric">
            <span class="label"
              ><mat-icon fontSet="material-symbols-outlined"
                >electric_moped</mat-icon
              >Veículos ativos</span
            >
            <strong>{{ d.activeProducts }}</strong>
          </div>
          <div class="metric">
            <span class="label"
              ><mat-icon fontSet="material-symbols-outlined">forum</mat-icon
              >Contatos em 30 dias</span
            >
            <strong>{{ d.leadsLast30Days }}</strong>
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
                  <span class="what">{{ label(entry.action) }}</span>
                  @if (entry.tenant || entry.actor) {
                    <span class="where"
                      >{{ entry.tenant?.name }}
                      @if (entry.tenant && entry.actor) {
                        ·
                      }
                      {{ entry.actor?.name }}</span
                    >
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

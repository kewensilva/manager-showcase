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
import { StatusBadge } from '@manager-showcase/admin/ui';
import { StoreApi } from '../../core/store-api';

@Component({
  selector: 'sa-dashboard-page',
  imports: [DatePipe, RouterLink, MatButtonModule, StatusBadge],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .stats {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(160px, 100%), 1fr));
      gap: 12px;
    }
    .stat {
      padding: 16px;
      border-radius: 12px;
      background: var(--mat-sys-surface-container);
      color: inherit;
      text-decoration: none;
    }
    .stat strong {
      display: block;
      font: var(--mat-sys-headline-medium);
    }
    .stat span {
      color: var(--mat-sys-on-surface-variant);
      font: var(--mat-sys-label-large);
    }
    .storefront {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
    }
    .storefront p {
      margin: 4px 0 0;
    }
    ul {
      list-style: none;
      margin: 0;
      padding: 0;
    }
    li {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 4px 12px;
      padding: 10px 0;
      border-bottom: 1px solid var(--mat-sys-outline-variant);
    }
    li:last-child {
      border-bottom: 0;
    }
    .meter {
      height: 8px;
      border-radius: 4px;
      background: var(--mat-sys-surface-container-high);
      overflow: hidden;
      margin-top: 6px;
    }
    .meter div {
      height: 100%;
      background: var(--mat-sys-primary);
    }
  `,
  template: `
    <section class="page">
      <header class="page-header">
        <h1>Início</h1>
        <a mat-flat-button routerLink="/produtos/novo">Novo veículo</a>
      </header>

      @if (data.error()) {
        <p class="panel">{{ message(data.error()) }}</p>
      } @else if (data.value(); as d) {
        <div class="panel storefront">
          <div>
            <strong>Sua vitrine</strong>
            <ui-status kind="storefront" [value]="d.storefront.status" />
            <p class="muted">
              {{
                d.storefront.template
                  ? 'Template ' + d.storefront.template
                  : 'Template ainda não definido'
              }}
              @if (d.storefront.status !== 'PUBLISHED') {
                · a publicação é feita pela equipe da plataforma
              }
            </p>
          </div>
          @if (d.storefront.url && d.storefront.status === 'PUBLISHED') {
            <a
              mat-stroked-button
              [href]="d.storefront.url"
              target="_blank"
              rel="noopener"
              >Ver vitrine</a
            >
          }
        </div>

        <div class="stats">
          <a class="stat" routerLink="/leads" [queryParams]="{ status: 'NEW' }">
            <strong>{{ d.leads.new }}</strong
            ><span>Contatos novos</span>
          </a>
          <div class="stat">
            <strong>{{ d.leads.last30Days }}</strong
            ><span>Contatos em 30 dias</span>
          </div>
          <div class="stat">
            <strong>{{ d.whatsappClicksLast30Days }}</strong
            ><span>Cliques no WhatsApp (30 dias)</span>
          </div>
          <a
            class="stat"
            routerLink="/produtos"
            [queryParams]="{ status: 'ACTIVE' }"
          >
            <strong>{{ d.products.ACTIVE }}</strong
            ><span>Veículos na vitrine</span>
          </a>
          <a
            class="stat"
            routerLink="/produtos"
            [queryParams]="{ status: 'DRAFT' }"
          >
            <strong>{{ d.products.DRAFT }}</strong
            ><span>Rascunhos</span>
          </a>
        </div>

        @if (d.plan.planName) {
          <div class="panel">
            <h2>Plano {{ d.plan.planName }}</h2>
            <p class="muted">
              Veículos: {{ d.plan.products
              }}{{ d.plan.maxProducts ? ' de ' + d.plan.maxProducts : '' }} ·
              Usuários: {{ d.plan.users
              }}{{ d.plan.maxUsers ? ' de ' + d.plan.maxUsers : '' }}
            </p>
            @if (d.plan.maxProducts) {
              <div
                class="meter"
                role="progressbar"
                aria-label="Uso de veículos do plano"
                [attr.aria-valuenow]="d.plan.products"
                aria-valuemin="0"
                [attr.aria-valuemax]="d.plan.maxProducts"
              >
                <div
                  [style.width.%]="(100 * d.plan.products) / d.plan.maxProducts"
                ></div>
              </div>
            }
          </div>
        }

        <div class="panel">
          <h2>Últimos contatos</h2>
          <ul>
            @for (lead of d.recentLeads; track lead.id) {
              <li>
                <span class="muted">{{
                  lead.createdAt | date: 'dd/MM HH:mm'
                }}</span>
                <strong>{{ lead.name }}</strong>
                @if (lead.product) {
                  <span class="muted">· {{ lead.product.name }}</span>
                }
                <ui-status kind="lead" [value]="lead.status" />
              </li>
            } @empty {
              <p class="empty">
                Nenhum contato ainda. Eles chegam pelo formulário da vitrine.
              </p>
            }
          </ul>
        </div>
      } @else {
        <p class="muted">Carregando…</p>
      }
    </section>
  `,
})
export class DashboardPage {
  private readonly api = inject(StoreApi);
  protected readonly data = resource({ loader: () => this.api.overview() });
  protected readonly message = (error: unknown) => errorMessage(error);
}

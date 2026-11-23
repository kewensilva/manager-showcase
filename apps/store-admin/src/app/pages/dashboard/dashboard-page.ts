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
import { StatusBadge } from '@manager-showcase/admin/ui';
import { AftersalesApi } from '../../core/aftersales-api';
import { StoreApi } from '../../core/store-api';

@Component({
  selector: 'sa-dashboard-page',
  imports: [DatePipe, RouterLink, MatButtonModule, MatIconModule, StatusBadge],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .storefront {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
    }
    .storefront .title {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 10px;
      font-size: 15px;
      font-weight: 600;
    }
    .storefront p {
      margin: 4px 0 0;
    }
    .columns {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(360px, 100%), 1fr));
      gap: 20px;
      align-items: start;
    }
    ul {
      list-style: none;
      margin: 0;
      padding: 0;
    }
    li {
      display: grid;
      grid-template-columns: auto 1fr auto;
      align-items: center;
      gap: 12px;
      padding: 11px 0;
      border-bottom: 1px solid var(--sa-border);
    }
    li:last-child {
      border-bottom: 0;
    }
    .who {
      display: grid;
      place-items: center;
      width: 32px;
      height: 32px;
      border-radius: 50%;
      background: var(--sa-hover);
      color: var(--sa-text-soft);
      font-weight: 600;
      font-size: 12px;
    }
    li div {
      min-width: 0;
    }
    li strong {
      display: block;
      overflow: hidden;
      font-weight: 500;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    li small {
      color: var(--sa-text-soft);
    }
    .plan dl {
      display: grid;
      gap: 16px;
      margin: 4px 0 0;
    }
    .plan dt {
      display: flex;
      justify-content: space-between;
      font-size: 14px;
    }
    .plan dd {
      margin: 8px 0 0;
    }
    .meter {
      height: 6px;
      border-radius: 3px;
      background: var(--sa-hover);
      overflow: hidden;
    }
    .meter div {
      height: 100%;
      background: var(--sa-accent);
    }
  `,
  template: `
    <section class="page">
      <header class="page-header">
        <div>
          <h1>Início</h1>
          <p class="muted">
            Resumo de {{ data.value()?.store?.name ?? 'sua loja' }} hoje
          </p>
        </div>
        <a mat-flat-button routerLink="/produtos/novo">
          <mat-icon fontSet="material-symbols-outlined">add</mat-icon>
          Novo veículo
        </a>
      </header>

      @if (data.error()) {
        <p class="panel">{{ message(data.error()) }}</p>
      } @else if (data.value(); as d) {
        <div class="panel storefront">
          <div>
            <div class="title">
              Sua vitrine
              <ui-status kind="storefront" [value]="d.storefront.status" />
            </div>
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
              >Ver vitrine
              <mat-icon fontSet="material-symbols-outlined" iconPositionEnd
                >open_in_new</mat-icon
              ></a
            >
          }
        </div>

        <div class="metrics">
          <a
            class="metric"
            routerLink="/leads"
            [queryParams]="{ status: 'NEW' }"
          >
            <span class="label"
              ><mat-icon fontSet="material-symbols-outlined"
                >mark_chat_unread</mat-icon
              >Contatos novos</span
            >
            <strong>{{ d.leads.new }}</strong>
          </a>
          <div class="metric">
            <span class="label"
              ><mat-icon fontSet="material-symbols-outlined">forum</mat-icon
              >Contatos em 30 dias</span
            >
            <strong>{{ d.leads.last30Days }}</strong>
          </div>
          <div class="metric">
            <span class="label"
              ><mat-icon fontSet="material-symbols-outlined">chat</mat-icon
              >Cliques no WhatsApp (30 dias)</span
            >
            <strong>{{ d.whatsappClicksLast30Days }}</strong>
          </div>
          <a
            class="metric"
            routerLink="/produtos"
            [queryParams]="{ status: 'ACTIVE' }"
          >
            <span class="label"
              ><mat-icon fontSet="material-symbols-outlined"
                >electric_moped</mat-icon
              >Veículos na vitrine</span
            >
            <strong>{{ d.products.ACTIVE }}</strong>
          </a>
          <a
            class="metric"
            routerLink="/produtos"
            [queryParams]="{ status: 'DRAFT' }"
          >
            <span class="label"
              ><mat-icon fontSet="material-symbols-outlined">edit_note</mat-icon
              >Rascunhos</span
            >
            <strong>{{ d.products.DRAFT }}</strong>
          </a>
        </div>

        @if (aftersales.value(); as a) {
          <h2 class="section-title">Pós-venda</h2>
          <div class="metrics">
            <a
              class="metric"
              routerLink="/revisoes"
              [class.attention]="a.reminderQueue > 0"
            >
              <span class="label"
                ><mat-icon fontSet="material-symbols-outlined"
                  >notifications_active</mat-icon
                >Lembretes para enviar hoje</span
              >
              <strong>{{ a.reminderQueue }}</strong>
            </a>
            <a class="metric" routerLink="/revisoes">
              <span class="label"
                ><mat-icon fontSet="material-symbols-outlined"
                  >event_upcoming</mat-icon
                >Revisões nos próximos 7 dias</span
              >
              <strong>{{ a.maintenance.upcomingWeek }}</strong>
            </a>
            <a
              class="metric"
              routerLink="/revisoes"
              [class.attention]="
                a.maintenance.overdue + a.maintenance.requested > 0
              "
            >
              <span class="label"
                ><mat-icon fontSet="material-symbols-outlined"
                  >event_busy</mat-icon
                >Revisões atrasadas ou pedidas</span
              >
              <strong>{{
                a.maintenance.overdue + a.maintenance.requested
              }}</strong>
            </a>
            <a class="metric" routerLink="/oficina">
              <span class="label"
                ><mat-icon fontSet="material-symbols-outlined"
                  >handyman</mat-icon
                >OS em aberto ({{ a.serviceOrders.ready }} prontas)</span
              >
              <strong>{{
                a.serviceOrders.open + a.serviceOrders.ready
              }}</strong>
            </a>
            <a class="metric" routerLink="/garantias">
              <span class="label"
                ><mat-icon fontSet="material-symbols-outlined"
                  >verified_user</mat-icon
                >Garantias vencendo em 30 dias</span
              >
              <strong>{{ a.warranties.expiring }}</strong>
            </a>
          </div>
        }

        <div class="columns">
          <div class="panel">
            <div class="panel-head">
              <h2>Últimos contatos</h2>
              <a class="more-link" routerLink="/leads"
                >Ver todos
                <mat-icon fontSet="material-symbols-outlined"
                  >chevron_right</mat-icon
                ></a
              >
            </div>
            <ul>
              @for (lead of d.recentLeads; track lead.id) {
                <li>
                  <span class="who" aria-hidden="true">{{
                    lead.name.charAt(0).toUpperCase()
                  }}</span>
                  <div>
                    <strong>{{ lead.name }}</strong>
                    <small
                      >{{ lead.createdAt | date: 'dd/MM HH:mm' }}
                      @if (lead.product) {
                        · {{ lead.product.name }}
                      }
                    </small>
                  </div>
                  <ui-status kind="lead" [value]="lead.status" />
                </li>
              } @empty {
                <p class="empty">
                  Nenhum contato ainda. Eles chegam pelo formulário da vitrine.
                </p>
              }
            </ul>
          </div>

          @if (d.plan.planName) {
            <div class="panel plan">
              <h2>Plano {{ d.plan.planName }}</h2>
              <dl>
                <div>
                  <dt>
                    <span>Veículos</span>
                    <span class="muted"
                      >{{ d.plan.products
                      }}{{
                        d.plan.maxProducts ? ' de ' + d.plan.maxProducts : ''
                      }}</span
                    >
                  </dt>
                  @if (d.plan.maxProducts) {
                    <dd>
                      <div
                        class="meter"
                        role="progressbar"
                        aria-label="Uso de veículos do plano"
                        [attr.aria-valuenow]="d.plan.products"
                        aria-valuemin="0"
                        [attr.aria-valuemax]="d.plan.maxProducts"
                      >
                        <div
                          [style.width.%]="
                            (100 * d.plan.products) / d.plan.maxProducts
                          "
                        ></div>
                      </div>
                    </dd>
                  }
                </div>
                <div>
                  <dt>
                    <span>Usuários</span>
                    <span class="muted"
                      >{{ d.plan.users
                      }}{{
                        d.plan.maxUsers ? ' de ' + d.plan.maxUsers : ''
                      }}</span
                    >
                  </dt>
                  @if (d.plan.maxUsers) {
                    <dd>
                      <div
                        class="meter"
                        role="progressbar"
                        aria-label="Uso de usuários do plano"
                        [attr.aria-valuenow]="d.plan.users"
                        aria-valuemin="0"
                        [attr.aria-valuemax]="d.plan.maxUsers"
                      >
                        <div
                          [style.width.%]="
                            (100 * d.plan.users) / d.plan.maxUsers
                          "
                        ></div>
                      </div>
                    </dd>
                  }
                </div>
              </dl>
            </div>
          }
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
  private readonly aftersalesApi = inject(AftersalesApi);
  protected readonly aftersales = resource({
    loader: () => this.aftersalesApi.overview(),
  });
  protected readonly message = (error: unknown) => errorMessage(error);
}

import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  resource,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { AuthStore, errorMessage } from '@manager-showcase/admin/auth';
import { StatusBadge } from '@manager-showcase/admin/ui';
import { AftersalesApi } from '../../core/aftersales-api';
import { StoreApi } from '../../core/store-api';

@Component({
  selector: 'sa-dashboard-page',
  imports: [DatePipe, RouterLink, MatButtonModule, MatIconModule, StatusBadge],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .section-title {
      margin: 8px 0 -8px;
      font-size: 16px;
    }
    .hello p {
      margin: 4px 0 0;
    }
    .stats {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(150px, 100%), 1fr));
      gap: 16px;
    }
    .stat {
      display: grid;
      grid-template-columns: auto 1fr;
      align-items: center;
      gap: 4px 14px;
      padding: 18px;
      border: 1px solid var(--sa-border);
      border-radius: var(--sa-radius);
      background: var(--sa-card);
      box-shadow: var(--sa-shadow);
      color: inherit;
      text-decoration: none;
      transition:
        transform 0.12s,
        box-shadow 0.12s;
    }
    a.stat:hover {
      transform: translateY(-2px);
      box-shadow: 0 8px 24px rgb(16 24 40 / 0.08);
    }
    .icon {
      display: grid;
      grid-row: span 2;
      place-items: center;
      width: 44px;
      height: 44px;
      border-radius: 12px;
      background: var(--tone-bg);
      color: var(--tone-fg);
    }
    .green {
      --tone-bg: light-dark(#e3f6e8, #12301d);
      --tone-fg: light-dark(#15803d, #4ade80);
    }
    .blue {
      --tone-bg: light-dark(#e0efff, #0f2740);
      --tone-fg: light-dark(#1d4ed8, #60a5fa);
    }
    .teal {
      --tone-bg: light-dark(#dcf7f4, #0d2e2b);
      --tone-fg: light-dark(#0f766e, #2dd4bf);
    }
    .amber {
      --tone-bg: light-dark(#fff3d6, #3a2c08);
      --tone-fg: light-dark(#b45309, #fbbf24);
    }
    .slate {
      --tone-bg: light-dark(#eef1f5, #1c2632);
      --tone-fg: light-dark(#475569, #94a3b8);
    }
    .stat strong {
      font:
        700 28px/1 Inter,
        system-ui,
        sans-serif;
      letter-spacing: -0.02em;
    }
    .stat span:last-child {
      color: var(--sa-text-soft);
      font-size: 13px;
    }
    .storefront {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      overflow: hidden;
      position: relative;
      background:
        radial-gradient(
          circle at 100% 0%,
          light-dark(#d9eaff, #13304f),
          transparent 45%
        ),
        var(--sa-card);
    }
    .storefront .title {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 10px;
      font:
        600 17px/1.3 Inter,
        system-ui,
        sans-serif;
    }
    .storefront p {
      margin: 6px 0 0;
    }
    .columns {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(360px, 100%), 1fr));
      gap: 16px;
      align-items: start;
    }
    .panel-head {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      gap: 12px;
      margin-bottom: 8px;
    }
    .panel-head h2 {
      margin: 0;
    }
    .panel-head a {
      color: var(--sa-accent);
      font-weight: 600;
      font-size: 14px;
      text-decoration: none;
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
      padding: 12px 0;
      border-bottom: 1px solid var(--sa-border);
    }
    li:last-child {
      border-bottom: 0;
    }
    .who {
      display: grid;
      place-items: center;
      width: 36px;
      height: 36px;
      border-radius: 50%;
      background: var(--sa-accent-soft);
      color: var(--sa-accent);
      font-weight: 700;
      font-size: 13px;
    }
    li div {
      min-width: 0;
    }
    li strong {
      display: block;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    li small {
      color: var(--sa-text-soft);
    }
    .plan dl {
      display: grid;
      gap: 16px;
      margin: 16px 0 0;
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
      height: 8px;
      border-radius: 4px;
      background: light-dark(#eef1f5, #1c2632);
      overflow: hidden;
    }
    .meter div {
      height: 100%;
      border-radius: 4px;
      background: linear-gradient(
        90deg,
        var(--brand-blue),
        var(--brand-orange)
      );
    }
  `,
  template: `
    <section class="page">
      <header class="page-header">
        <div class="hello">
          <h1>Olá, {{ firstName() }} 👋</h1>
          <p class="muted">
            Resumo da {{ data.value()?.store?.name ?? 'sua loja' }} hoje.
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

        <div class="stats">
          <a
            class="stat green"
            routerLink="/leads"
            [queryParams]="{ status: 'NEW' }"
          >
            <span class="icon"
              ><mat-icon fontSet="material-symbols-outlined"
                >mark_chat_unread</mat-icon
              ></span
            >
            <strong>{{ d.leads.new }}</strong>
            <span>Contatos novos</span>
          </a>
          <div class="stat blue">
            <span class="icon"
              ><mat-icon fontSet="material-symbols-outlined"
                >forum</mat-icon
              ></span
            >
            <strong>{{ d.leads.last30Days }}</strong>
            <span>Contatos em 30 dias</span>
          </div>
          <div class="stat teal">
            <span class="icon"
              ><mat-icon fontSet="material-symbols-outlined"
                >chat</mat-icon
              ></span
            >
            <strong>{{ d.whatsappClicksLast30Days }}</strong>
            <span>Cliques no WhatsApp (30 dias)</span>
          </div>
          <a
            class="stat amber"
            routerLink="/produtos"
            [queryParams]="{ status: 'ACTIVE' }"
          >
            <span class="icon"
              ><mat-icon fontSet="material-symbols-outlined"
                >electric_moped</mat-icon
              ></span
            >
            <strong>{{ d.products.ACTIVE }}</strong>
            <span>Veículos na vitrine</span>
          </a>
          <a
            class="stat slate"
            routerLink="/produtos"
            [queryParams]="{ status: 'DRAFT' }"
          >
            <span class="icon"
              ><mat-icon fontSet="material-symbols-outlined"
                >edit_note</mat-icon
              ></span
            >
            <strong>{{ d.products.DRAFT }}</strong>
            <span>Rascunhos</span>
          </a>
        </div>

        @if (aftersales.value(); as a) {
          <h2 class="section-title">Pós-venda</h2>
          <div class="stats">
            <a class="stat green" routerLink="/revisoes">
              <span class="icon"
                ><mat-icon fontSet="material-symbols-outlined"
                  >notifications_active</mat-icon
                ></span
              >
              <strong>{{ a.reminderQueue }}</strong>
              <span>Lembretes para enviar hoje</span>
            </a>
            <a class="stat blue" routerLink="/revisoes">
              <span class="icon"
                ><mat-icon fontSet="material-symbols-outlined"
                  >event_upcoming</mat-icon
                ></span
              >
              <strong>{{ a.maintenance.upcomingWeek }}</strong>
              <span>Revisões nos próximos 7 dias</span>
            </a>
            <a class="stat amber" routerLink="/revisoes">
              <span class="icon"
                ><mat-icon fontSet="material-symbols-outlined"
                  >event_busy</mat-icon
                ></span
              >
              <strong>{{
                a.maintenance.overdue + a.maintenance.requested
              }}</strong>
              <span>Revisões atrasadas ou pedidas</span>
            </a>
            <a class="stat teal" routerLink="/oficina">
              <span class="icon"
                ><mat-icon fontSet="material-symbols-outlined"
                  >handyman</mat-icon
                ></span
              >
              <strong>{{
                a.serviceOrders.open + a.serviceOrders.ready
              }}</strong>
              <span>OS em aberto ({{ a.serviceOrders.ready }} prontas)</span>
            </a>
            <a class="stat slate" routerLink="/garantias">
              <span class="icon"
                ><mat-icon fontSet="material-symbols-outlined"
                  >verified_user</mat-icon
                ></span
              >
              <strong>{{ a.warranties.expiring }}</strong>
              <span>Garantias vencendo em 30 dias</span>
            </a>
          </div>
        }

        <div class="columns">
          <div class="panel">
            <div class="panel-head">
              <h2>Últimos contatos</h2>
              <a routerLink="/leads">Ver todos →</a>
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
  private readonly auth = inject(AuthStore);
  protected readonly data = resource({ loader: () => this.api.overview() });
  private readonly aftersalesApi = inject(AftersalesApi);
  protected readonly aftersales = resource({
    loader: () => this.aftersalesApi.overview(),
  });
  protected readonly firstName = computed(
    () => this.auth.user()?.name.split(' ')[0] ?? '',
  );
  protected readonly message = (error: unknown) => errorMessage(error);
}

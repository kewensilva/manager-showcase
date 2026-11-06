import { isPlatformBrowser } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  PLATFORM_ID,
  computed,
  inject,
  resource,
  signal,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import type {
  MaintenanceStatus,
  ServiceOrderStatus,
  WarrantyKind,
} from '@manager-showcase/shared/contracts';
import {
  StoreContext,
  StorefrontApi,
  formatMoney,
  whatsappUrl,
} from '@manager-showcase/storefront/templates';
import { Seo } from '../../seo';

const DATE = new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC' });

const WARRANTY: Record<WarrantyKind, string> = {
  VEHICLE: 'Garantia do veículo',
  BATTERY: 'Garantia da bateria',
  EXTENDED: 'Garantia estendida',
};
const MAINTENANCE: Record<MaintenanceStatus, string> = {
  PENDING: 'Prevista',
  REQUESTED: 'Agendamento pedido',
  SCHEDULED: 'Agendada',
  DONE: 'Feita',
  MISSED: 'Não realizada',
};
const ORDER: Record<ServiceOrderStatus, string> = {
  OPEN: 'Aberta',
  IN_PROGRESS: 'Em andamento',
  WAITING_PARTS: 'Aguardando peças',
  READY: 'Pronta para retirar',
  DELIVERED: 'Entregue',
  CANCELED: 'Cancelada',
};

/**
 * "Minha moto": garantias, revisões e serviços das motos do cliente. Os dados
 * vêm só no navegador (o cookie da sessão não passa pela renderização).
 */
@Component({
  selector: 'sf-portal-page',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrls: ['../page.scss', './portal.scss'],
  template: `
    <div class="page">
      @if (data.value(); as me) {
        <div class="head">
          <div>
            <h1>Olá, {{ firstName() }}!</h1>
            <p class="lead">Suas motos na {{ storeName() }}.</p>
          </div>
          <button type="button" class="link" (click)="logout()">Sair</button>
        </div>

        @for (sale of me.sales; track sale.id) {
          <section class="card bike">
            <header>
              <h2>{{ sale.vehicleName }}</h2>
              <span class="hint">
                Comprada em {{ date(sale.soldAt) }}
                {{ sale.colorName ? '· ' + sale.colorName : '' }}
                {{ sale.plate ? '· ' + sale.plate : '' }}
              </span>
            </header>

            @if (sale.warranties.length) {
              <h3>Garantia</h3>
              <ul class="warranties">
                @for (w of sale.warranties; track w.kind + w.startsAt) {
                  <li>
                    <span>{{ warranty[w.kind] }}</span>
                    <span class="hint"
                      >até {{ date(w.endsAt) }} ·
                      {{ remaining(w.endsAt) }}</span
                    >
                    <span class="bar"
                      ><i [style.width.%]="progress(w.startsAt, w.endsAt)"></i
                    ></span>
                  </li>
                }
              </ul>
            }

            @if (sale.maintenance.length) {
              <h3>Revisões</h3>
              <ul class="services">
                @for (m of sale.maintenance; track m.id) {
                  <li [class.done]="m.status === 'DONE'">
                    <div>
                      <strong>{{ m.title }}</strong>
                      <span class="hint">
                        {{ m.dueAt ? 'Prevista para ' + date(m.dueAt) : '' }}
                        {{ m.dueKm ? '· aos ' + m.dueKm + ' km' : '' }}
                        {{
                          m.scheduledFor
                            ? '· agendada para ' + date(m.scheduledFor)
                            : ''
                        }}
                      </span>
                      @if (m.checklist.length) {
                        <span class="hint">{{ m.checklist.join(' · ') }}</span>
                      }
                    </div>
                    <div class="actions">
                      <span class="tag">{{ maintenance[m.status] }}</span>
                      @if (m.status === 'PENDING' || m.status === 'MISSED') {
                        <button
                          type="button"
                          class="primary small"
                          [disabled]="busy()"
                          (click)="request(m.id)"
                        >
                          Pedir agendamento
                        </button>
                      }
                    </div>
                  </li>
                }
              </ul>
            }

            @if (sale.serviceOrders.length) {
              <h3>Serviços na oficina</h3>
              <ul class="services">
                @for (o of sale.serviceOrders; track o.number) {
                  <li>
                    <div>
                      <strong>OS nº {{ o.number }}</strong>
                      <span class="hint"
                        >Aberta em {{ date(o.openedAt) }} ·
                        {{ money(o.total) }}</span
                      >
                    </div>
                    <span class="tag">{{ order[o.status] }}</span>
                  </li>
                }
              </ul>
            }
          </section>
        } @empty {
          <p class="card">Nenhuma moto encontrada no seu cadastro.</p>
        }

        @if (whatsapp(); as url) {
          <p class="hint">
            Dúvidas?
            <a [href]="url" target="_blank" rel="noopener"
              >Fale com a loja pelo WhatsApp</a
            >.
          </p>
        }
      } @else if (data.error()) {
        <p class="card">
          Não foi possível carregar seus dados.
          <a routerLink="/minha-moto/entrar">Entrar de novo</a>
        </p>
      } @else {
        <p class="count">Carregando…</p>
      }
    </div>
  `,
})
export class PortalPage {
  private readonly api = inject(StorefrontApi);
  private readonly router = inject(Router);
  private readonly context = inject(StoreContext);
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));

  protected readonly warranty = WARRANTY;
  protected readonly maintenance = MAINTENANCE;
  protected readonly order = ORDER;
  protected readonly money = formatMoney;
  protected readonly busy = signal(false);

  protected readonly data = resource({
    params: () => (this.browser ? true : undefined),
    loader: async () => {
      try {
        return await this.api.portal();
      } catch (error) {
        if (error instanceof HttpErrorResponse && error.status === 401) {
          await this.router.navigateByUrl('/minha-moto/entrar');
        }
        throw error;
      }
    },
  });

  protected readonly firstName = computed(
    () => this.data.value()?.name.split(' ')[0] ?? '',
  );
  protected readonly storeName = computed(() => this.context.store().name);
  protected readonly whatsapp = computed(() => {
    const number = this.context.store().whatsappNumber;
    return number
      ? whatsappUrl(number, 'Olá! Tenho uma dúvida sobre a minha moto.')
      : null;
  });

  constructor() {
    inject(Seo).set({
      title: 'Minha moto',
      path: '/minha-moto',
      noindex: true,
    });
  }

  protected date(value: string): string {
    return DATE.format(new Date(value));
  }

  protected remaining(endsAt: string): string {
    const days = Math.ceil(
      (new Date(endsAt).getTime() - Date.now()) / 86_400_000,
    );
    return days < 0
      ? 'vencida'
      : days === 0
        ? 'vence hoje'
        : `faltam ${days} dias`;
  }

  protected progress(start: string, end: string): number {
    const total = new Date(end).getTime() - new Date(start).getTime();
    const used = Date.now() - new Date(start).getTime();
    return total > 0 ? Math.min(100, Math.max(0, (used / total) * 100)) : 100;
  }

  protected async request(id: string): Promise<void> {
    this.busy.set(true);
    try {
      await this.api.requestMaintenance(id);
      this.data.reload();
    } finally {
      this.busy.set(false);
    }
  }

  protected async logout(): Promise<void> {
    await this.api.portalLogout().catch(() => undefined);
    await this.router.navigateByUrl('/minha-moto/entrar');
  }
}

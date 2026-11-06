import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  resource,
  signal,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { errorMessage } from '@manager-showcase/admin/auth';
import type { ServiceOrderStatus } from '@manager-showcase/shared/contracts';
import { AftersalesApi, ServiceOrder } from '../../core/aftersales-api';
import { ORDER_STATUS, ORDER_TYPE, day, money } from './aftersales-labels';

const BOARD: ServiceOrderStatus[] = [
  'OPEN',
  'IN_PROGRESS',
  'WAITING_PARTS',
  'READY',
];

/** Oficina: quadro das OS em aberto por status, e as encerradas. */
@Component({
  selector: 'sa-service-orders-page',
  imports: [RouterLink, MatButtonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .board {
      display: grid;
      grid-template-columns: repeat(4, minmax(220px, 1fr));
      gap: 14px;
      overflow-x: auto;
      padding-bottom: 4px;
    }
    .column {
      display: grid;
      align-content: start;
      gap: 10px;
      min-width: 0;
      padding: 12px;
      border-radius: var(--sa-radius);
      background: light-dark(#eef1f5, #0f151d);
    }
    .column h2 {
      display: flex;
      justify-content: space-between;
      margin: 0 4px 4px;
      font-size: 14px;
    }
    .card {
      display: grid;
      gap: 4px;
      padding: 12px 14px;
      border: 1px solid var(--sa-border);
      border-radius: 12px;
      background: var(--sa-card);
      color: inherit;
      text-decoration: none;
      box-shadow: var(--sa-shadow);
    }
    .card:hover {
      border-color: var(--sa-accent);
    }
    .card .top {
      display: flex;
      justify-content: space-between;
      gap: 8px;
    }
    .closed a {
      color: inherit;
    }
  `,
  template: `
    <section class="page">
      <header class="page-header">
        <h1>Oficina</h1>
        <a mat-flat-button routerLink="/oficina/nova">Nova OS</a>
      </header>

      <div class="tabs" role="tablist">
        <button
          type="button"
          [class.active]="view() === 'open'"
          (click)="view.set('open')"
        >
          Em aberto
        </button>
        <button
          type="button"
          [class.active]="view() === 'closed'"
          (click)="view.set('closed')"
        >
          Entregues e canceladas
        </button>
      </div>

      @if (orders.error()) {
        <p class="panel">{{ message(orders.error()) }}</p>
      } @else if (view() === 'open') {
        <div class="board">
          @for (col of columns(); track col.status) {
            <div class="column">
              <h2>
                {{ labels[col.status].label }}
                <span class="sub">{{ col.items.length }}</span>
              </h2>
              @for (o of col.items; track o.id) {
                <a class="card" [routerLink]="['/oficina', o.id]">
                  <span class="top">
                    <strong>OS nº {{ o.number }}</strong>
                    <span class="sub">{{ types[o.type] }}</span>
                  </span>
                  <span>{{ o.customer.name }}</span>
                  <span class="sub">{{
                    o.sale?.vehicleName ?? 'Veículo não informado'
                  }}</span>
                  <span class="sub"
                    >Aberta em {{ day(o.openedAt) }} ·
                    {{ money(o.total) }}</span
                  >
                </a>
              } @empty {
                <span class="sub">Nenhuma OS.</span>
              }
            </div>
          }
        </div>
      } @else {
        <div class="panel closed">
          @for (o of closed.value()?.items ?? []; track o.id) {
            <div class="row-item">
              <div class="row-main">
                <a [routerLink]="['/oficina', o.id]"
                  ><strong>OS nº {{ o.number }}</strong> ·
                  {{ o.customer.name }}</a
                >
                <span class="sub"
                  >{{ o.sale?.vehicleName ?? '' }} · {{ money(o.total) }}</span
                >
              </div>
              <span [class]="'chip ' + labels[o.status].tone">{{
                labels[o.status].label
              }}</span>
            </div>
          } @empty {
            <p class="muted">Nenhuma OS encerrada.</p>
          }
        </div>
      }
    </section>
  `,
})
export class ServiceOrdersPage {
  private readonly api = inject(AftersalesApi);

  protected readonly labels = ORDER_STATUS;
  protected readonly types = ORDER_TYPE;
  protected readonly day = day;
  protected readonly money = money;
  protected readonly view = signal<'open' | 'closed'>('open');

  protected readonly orders = resource({
    loader: () =>
      this.api.serviceOrders({ page: 1, pageSize: 100, open: true }),
  });
  protected readonly closed = resource({
    params: () => (this.view() === 'closed' ? true : undefined),
    loader: async () => {
      const [delivered, canceled] = await Promise.all([
        this.api.serviceOrders({ page: 1, pageSize: 50, status: 'DELIVERED' }),
        this.api.serviceOrders({ page: 1, pageSize: 20, status: 'CANCELED' }),
      ]);
      return {
        items: [...delivered.items, ...canceled.items].sort(
          (a, b) => b.number - a.number,
        ),
      };
    },
  });

  protected readonly columns = computed(() => {
    const items: ServiceOrder[] = this.orders.value()?.items ?? [];
    return BOARD.map((status) => ({
      status,
      items: items.filter((o) => o.status === status),
    }));
  });

  protected readonly message = (error: unknown) => errorMessage(error);
}

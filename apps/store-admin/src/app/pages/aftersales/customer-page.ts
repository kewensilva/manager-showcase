import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  resource,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { errorMessage } from '@manager-showcase/admin/auth';
import { AftersalesApi, CustomerDetail } from '../../core/aftersales-api';
import {
  MAINTENANCE_STATUS,
  ORDER_STATUS,
  ORDER_TYPE,
  WARRANTY_KIND,
  cpf,
  day,
  daysUntil,
  money,
  phone,
  whatsapp,
} from './aftersales-labels';

interface TimelineEvent {
  date: string;
  icon: string;
  title: string;
  detail: string;
  link?: unknown[];
}

/** Ficha do cliente: dados, motos compradas e linha do tempo do pós-venda. */
@Component({
  selector: 'sa-customer-page',
  imports: [DatePipe, RouterLink, MatButtonModule, MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .back {
      justify-self: start;
      margin-bottom: -12px;
    }
    .info {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
      gap: 12px 24px;
      margin: 0;
    }
    .info dt {
      color: var(--sa-text-soft);
      font-size: 12px;
    }
    .info dd {
      margin: 2px 0 0;
      font-weight: 600;
    }
    .bikes {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(320px, 100%), 1fr));
      gap: 16px;
    }
    .bike h3 {
      margin: 0;
      font-size: 17px;
    }
    .bike a.title {
      color: inherit;
      text-decoration: none;
    }
    .warranty {
      display: grid;
      gap: 4px;
      margin-top: 10px;
    }
    .bar {
      height: 6px;
      border-radius: 99px;
      background: var(--sa-border);
      overflow: hidden;
    }
    .bar i {
      display: block;
      height: 100%;
      background: var(--sa-accent);
    }
    .next {
      margin-top: 12px;
      padding-top: 10px;
      border-top: 1px solid var(--sa-border);
    }
    .timeline {
      display: grid;
      gap: 0;
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .timeline li {
      display: grid;
      grid-template-columns: 36px 1fr auto;
      gap: 12px;
      padding: 10px 0;
      border-top: 1px solid var(--sa-border);
    }
    .timeline li:first-child {
      border-top: 0;
    }
    .timeline mat-icon {
      color: var(--sa-accent);
    }
    .timeline a {
      color: inherit;
    }
  `,
  template: `
    <section class="page">
      <a mat-button class="back" routerLink="/clientes"
        ><mat-icon fontSet="material-symbols-outlined">arrow_back</mat-icon
        >Clientes</a
      >

      @if (customer.error()) {
        <p class="panel">{{ message(customer.error()) }}</p>
      } @else if (customer.value(); as c) {
        <header class="page-header">
          <div>
            <h1>{{ c.name }}</h1>
            <span class="sub"
              >Cliente desde {{ c.createdAt | date: 'dd/MM/yyyy' }}</span
            >
          </div>
          <div class="actions">
            @if (whatsappLink(); as url) {
              <a mat-stroked-button [href]="url" target="_blank" rel="noopener"
                >WhatsApp</a
              >
            }
            <a
              mat-stroked-button
              [routerLink]="['/oficina/nova']"
              [queryParams]="{ cliente: c.id }"
              >Abrir OS</a
            >
            <a
              mat-flat-button
              [routerLink]="['/vendas/nova']"
              [queryParams]="{ cliente: c.id }"
              >Registrar venda</a
            >
          </div>
        </header>

        <div class="panel">
          <dl class="info">
            <div>
              <dt>CPF</dt>
              <dd>{{ cpf(c.document) }}</dd>
            </div>
            <div>
              <dt>Telefone</dt>
              <dd>{{ phone(c.phone) ?? '—' }}</dd>
            </div>
            <div>
              <dt>E-mail</dt>
              <dd>{{ c.email ?? '—' }}</dd>
            </div>
            <div>
              <dt>Cidade</dt>
              <dd>
                {{ c.city ? c.city + (c.state ? '/' + c.state : '') : '—' }}
              </dd>
            </div>
            @if (c.notes) {
              <div>
                <dt>Observações</dt>
                <dd>{{ c.notes }}</dd>
              </div>
            }
          </dl>
        </div>

        <h2>Motos</h2>
        @if (c.sales.length) {
          <div class="bikes">
            @for (sale of c.sales; track sale.id) {
              <article class="panel bike">
                <a class="title" [routerLink]="['/vendas', sale.id]">
                  <h3>{{ sale.vehicleName }}</h3>
                </a>
                <span class="sub">
                  Comprada em {{ day(sale.soldAt) }} · {{ money(sale.total) }}
                  @if (sale.plate) {
                    · {{ sale.plate }}
                  }
                </span>
                @for (w of sale.warranties; track w.id) {
                  <div class="warranty">
                    <span class="sub">
                      Garantia {{ kinds[w.kind] }} até {{ day(w.endsAt) }}
                      @if (remaining(w.endsAt); as d) {
                        ({{ d > 0 ? d + ' dias' : 'vencida' }})
                      }
                    </span>
                    <span class="bar"
                      ><i [style.width.%]="progress(w.startsAt, w.endsAt)"></i
                    ></span>
                  </div>
                }
                @if (nextService(sale.maintenance); as m) {
                  <div class="next">
                    <span
                      class="chip"
                      [class]="'chip ' + statuses[m.status].tone"
                      >{{ statuses[m.status].label }}</span
                    >
                    {{ m.title }} —
                    {{ m.dueAt ? day(m.dueAt) : m.dueKm + ' km' }}
                  </div>
                }
              </article>
            }
          </div>
        } @else {
          <p class="panel muted">Nenhuma compra registrada.</p>
        }

        <h2>Histórico</h2>
        <div class="panel">
          @if (timeline().length) {
            <ol class="timeline">
              @for (e of timeline(); track $index) {
                <li>
                  <mat-icon fontSet="material-symbols-outlined">{{
                    e.icon
                  }}</mat-icon>
                  <span>
                    @if (e.link) {
                      <a [routerLink]="e.link"
                        ><strong>{{ e.title }}</strong></a
                      >
                    } @else {
                      <strong>{{ e.title }}</strong>
                    }
                    <div class="sub">{{ e.detail }}</div>
                  </span>
                  <span class="sub">{{ day(e.date) }}</span>
                </li>
              }
            </ol>
          } @else {
            <p class="muted">Sem eventos ainda.</p>
          }
        </div>
      } @else {
        <p class="muted">Carregando…</p>
      }
    </section>
  `,
})
export class CustomerPage {
  private readonly api = inject(AftersalesApi);

  /** Parâmetro de rota :id. */
  readonly id = input.required<string>();

  protected readonly customer = resource({
    params: () => this.id(),
    loader: ({ params }) => this.api.customer(params),
  });

  protected readonly cpf = cpf;
  protected readonly phone = phone;
  protected readonly day = day;
  protected readonly money = money;
  protected readonly kinds = WARRANTY_KIND;
  protected readonly statuses = MAINTENANCE_STATUS;

  protected readonly whatsappLink = computed(() => {
    const c = this.customer.value();
    return c
      ? whatsapp(c.phone, `Olá, ${c.name.split(' ')[0]}! Aqui é da loja.`)
      : null;
  });

  /** Compras, revisões feitas, OS e acionamentos de garantia, do mais novo ao mais antigo. */
  protected readonly timeline = computed<TimelineEvent[]>(() => {
    const c: CustomerDetail | undefined = this.customer.value();
    if (!c) return [];
    const events: TimelineEvent[] = [];
    for (const sale of c.sales) {
      events.push({
        date: sale.soldAt,
        icon: 'shopping_bag',
        title: `Comprou ${sale.vehicleName}`,
        detail: [
          money(sale.total),
          sale.colorName,
          sale.invoiceNumber && `NF ${sale.invoiceNumber}`,
        ]
          .filter(Boolean)
          .join(' · '),
        link: ['/vendas', sale.id],
      });
      for (const m of sale.maintenance) {
        if (m.status === 'DONE' && m.doneAt) {
          events.push({
            date: m.doneAt,
            icon: 'build',
            title: m.title,
            detail: `${sale.vehicleName} · revisão feita`,
          });
        }
      }
      for (const w of sale.warranties) {
        for (const claim of w.claims) {
          events.push({
            date: claim.openedAt,
            icon: 'verified_user',
            title: 'Acionou a garantia',
            detail: claim.description,
            link: ['/vendas', sale.id],
          });
        }
      }
    }
    for (const order of c.serviceOrders) {
      events.push({
        date: order.openedAt,
        icon: 'handyman',
        title: `OS nº ${order.number} · ${ORDER_TYPE[order.type]}`,
        detail: `${ORDER_STATUS[order.status].label}${order.sale ? ' · ' + order.sale.vehicleName : ''}`,
        link: ['/oficina', order.id],
      });
    }
    return events.sort((a, b) => b.date.localeCompare(a.date));
  });

  protected remaining(endsAt: string): number | null {
    return daysUntil(endsAt);
  }

  protected progress(start: string, end: string): number {
    const total = new Date(end).getTime() - new Date(start).getTime();
    const used = Date.now() - new Date(start).getTime();
    return total > 0 ? Math.min(100, Math.max(0, (used / total) * 100)) : 100;
  }

  protected nextService(list: CustomerDetail['sales'][number]['maintenance']) {
    return (
      list.find((m) => m.status !== 'DONE' && m.status !== 'MISSED') ?? null
    );
  }

  protected readonly message = (error: unknown) => errorMessage(error);
}

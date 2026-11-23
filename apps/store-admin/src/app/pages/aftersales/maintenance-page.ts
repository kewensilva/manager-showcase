import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  resource,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { Router, RouterLink } from '@angular/router';
import { AuthStore, errorMessage } from '@manager-showcase/admin/auth';
import { Notify } from '@manager-showcase/admin/ui';
import { AftersalesApi, ScheduleRow } from '../../core/aftersales-api';
import {
  MAINTENANCE_STATUS,
  day,
  daysUntil,
  phone,
  whatsapp,
} from './aftersales-labels';

type Filter = 'upcoming' | 'overdue' | 'requested' | 'scheduled' | 'done';

const FILTERS: { value: Filter; label: string }[] = [
  { value: 'upcoming', label: 'Próximos 30 dias' },
  { value: 'overdue', label: 'Atrasadas' },
  { value: 'requested', label: 'Pedidas pelo cliente' },
  { value: 'scheduled', label: 'Agendadas' },
  { value: 'done', label: 'Feitas' },
];

/**
 * Revisões: fila de lembretes do dia (WhatsApp em um clique) e a agenda,
 * com agendamento, abertura da OS e conclusão.
 */
@Component({
  selector: 'sa-maintenance-page',
  imports: [
    FormsModule,
    RouterLink,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatPaginatorModule,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .queue {
      border-left: 3px solid var(--sa-attention);
    }
    .queue h2 {
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .wa {
      --mat-button-filled-container-color: light-dark(#128c4a, #1f9d55);
      --mat-button-filled-label-text-color: #ffffff;
    }
    .date {
      width: 170px;
    }
    a.customer {
      color: inherit;
    }
  `,
  template: `
    <section class="page">
      <header class="page-header"><h1>Revisões</h1></header>

      @if (queue.value()?.length) {
        <div class="panel queue">
          <h2>
            Lembretes de hoje
            <span class="chip t-ok">{{ queue.value()?.length }}</span>
          </h2>
          <p class="sub">
            Revisões que vencem em até 15 dias ou estão atrasadas. O botão abre
            a conversa já escrita; ao voltar, o lembrete sai da fila.
          </p>
          @for (row of queue.value(); track row.id) {
            <div class="row-item">
              <div class="row-main">
                <span
                  ><strong>{{ row.sale.customer.name }}</strong> ·
                  {{ row.sale.vehicleName }}</span
                >
                <span class="sub">{{ row.title }} · {{ due(row) }}</span>
              </div>
              <div class="row-actions">
                @if (reminderLink(row); as url) {
                  <a
                    mat-flat-button
                    class="wa"
                    [href]="url"
                    target="_blank"
                    rel="noopener"
                    (click)="reminded(row)"
                    >Enviar no WhatsApp</a
                  >
                } @else {
                  <span class="sub">Sem telefone</span>
                  <button mat-button type="button" (click)="reminded(row)">
                    Marcar como avisado
                  </button>
                }
              </div>
            </div>
          }
        </div>
      }

      <div class="tabs" role="tablist">
        @for (f of filters; track f.value) {
          <button
            type="button"
            [class.active]="filter() === f.value"
            (click)="filter.set(f.value); page.set(0)"
          >
            {{ f.label }}
          </button>
        }
      </div>

      @if (list.error()) {
        <p class="panel">{{ message(list.error()) }}</p>
      } @else {
        <div class="panel">
          @for (row of list.value()?.items ?? []; track row.id) {
            <div class="row-item">
              <div class="row-main">
                <span>
                  <span [class]="'chip ' + statuses[row.status].tone">{{
                    statuses[row.status].label
                  }}</span>
                  <strong> {{ row.title }}</strong>
                </span>
                <span>
                  <a
                    class="customer"
                    [routerLink]="['/clientes', row.sale.customer.id]"
                    >{{ row.sale.customer.name }}</a
                  >
                  ·
                  <a class="customer" [routerLink]="['/vendas', row.sale.id]">{{
                    row.sale.vehicleName
                  }}</a>
                  {{ row.sale.plate ? '· ' + row.sale.plate : '' }}
                </span>
                <span class="sub">
                  {{ due(row) }}
                  {{
                    row.scheduledFor
                      ? '· agendada para ' + day(row.scheduledFor)
                      : ''
                  }}
                  {{
                    phone(row.sale.customer.phone)
                      ? '· ' + phone(row.sale.customer.phone)
                      : ''
                  }}
                </span>
              </div>
              <div class="row-actions">
                @if (row.status !== 'DONE') {
                  <mat-form-field class="date" subscriptSizing="dynamic">
                    <mat-label>Agendar para</mat-label>
                    <input
                      matInput
                      type="date"
                      [ngModel]="dateFor(row)"
                      (ngModelChange)="schedule(row, $event)"
                    />
                  </mat-form-field>
                  @if (row.serviceOrder) {
                    <a
                      mat-button
                      [routerLink]="['/oficina', row.serviceOrder.id]"
                      >OS nº {{ row.serviceOrder.number }}</a
                    >
                  } @else {
                    <button
                      mat-stroked-button
                      type="button"
                      (click)="openOrder(row)"
                    >
                      Abrir OS
                    </button>
                    <button mat-button type="button" (click)="done(row)">
                      Marcar feita
                    </button>
                  }
                } @else {
                  <span class="sub">Feita em {{ day(row.doneAt) }}</span>
                }
              </div>
            </div>
          } @empty {
            <p class="muted">Nada por aqui.</p>
          }
          <mat-paginator
            [length]="list.value()?.total ?? 0"
            [pageIndex]="page()"
            [pageSize]="20"
            [hidePageSize]="true"
            (page)="onPage($event)"
          />
        </div>
      }
    </section>
  `,
})
export class MaintenancePage {
  private readonly api = inject(AftersalesApi);
  private readonly notify = inject(Notify);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthStore);

  protected readonly filters = FILTERS;
  protected readonly statuses = MAINTENANCE_STATUS;
  protected readonly day = day;
  protected readonly phone = phone;
  protected readonly filter = signal<Filter>('upcoming');
  protected readonly page = signal(0);

  protected readonly queue = resource({ loader: () => this.api.reminders() });
  protected readonly list = resource({
    params: () => ({
      filter: this.filter(),
      page: this.page() + 1,
      pageSize: 20,
    }),
    loader: ({ params }) => this.api.maintenance(params),
  });
  private readonly storeName = computed(
    () => this.auth.activeTenant()?.tenantName ?? 'a loja',
  );

  protected due(row: ScheduleRow): string {
    if (!row.dueAt) return row.dueKm ? `aos ${row.dueKm} km` : 'sem data';
    const days = daysUntil(row.dueAt) ?? 0;
    const when =
      days === 0
        ? 'hoje'
        : days > 0
          ? `em ${days} dias`
          : `atrasada ${-days} dias`;
    return `${day(row.dueAt)} (${when})`;
  }

  protected dateFor(row: ScheduleRow): string {
    return row.scheduledFor?.slice(0, 10) ?? '';
  }

  protected reminderLink(row: ScheduleRow): string | null {
    const first = row.sale.customer.name.split(' ')[0];
    const days = daysUntil(row.dueAt) ?? 0;
    const when =
      days > 0 ? `está chegando (${day(row.dueAt)})` : 'já está na hora';
    return whatsapp(
      row.sale.customer.phone,
      `Olá, ${first}! Aqui é da ${this.storeName()}. A ${row.title.toLowerCase()} do seu ${row.sale.vehicleName} ${when}. Quer agendar? Manter as revisões em dia preserva a garantia e a bateria.`,
    );
  }

  private async run(
    action: () => Promise<unknown>,
    done?: string,
  ): Promise<void> {
    try {
      await action();
      if (done) this.notify.success(done);
      this.list.reload();
      this.queue.reload();
    } catch (error) {
      this.notify.error(error);
    }
  }

  protected reminded(row: ScheduleRow): Promise<void> {
    // Espera a aba do WhatsApp abrir antes de tirar o item da fila.
    return new Promise((resolve) =>
      setTimeout(
        () => resolve(this.run(() => this.api.markReminded(row.id))),
        300,
      ),
    );
  }

  protected schedule(row: ScheduleRow, date: string): Promise<void> {
    if (!date) return Promise.resolve();
    return this.run(
      () =>
        this.api.updateMaintenance(row.id, {
          status: 'SCHEDULED',
          scheduledFor: date,
        }),
      `Agendada para ${day(date)}`,
    );
  }

  protected done(row: ScheduleRow): Promise<void> {
    return this.run(
      () => this.api.updateMaintenance(row.id, { status: 'DONE' }),
      'Revisão concluída',
    );
  }

  protected async openOrder(row: ScheduleRow): Promise<void> {
    try {
      const order = await this.api.openMaintenanceOrder(row.id);
      this.notify.success(`OS nº ${order.number} aberta`);
      await this.router.navigate(['/oficina', order.id]);
    } catch (error) {
      this.notify.error(error);
    }
  }

  protected onPage(event: PageEvent): void {
    this.page.set(event.pageIndex);
  }

  protected readonly message = (error: unknown) => errorMessage(error);
}

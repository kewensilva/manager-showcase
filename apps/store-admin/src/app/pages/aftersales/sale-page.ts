import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  resource,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { Router, RouterLink } from '@angular/router';
import { AuthStore, errorMessage } from '@manager-showcase/admin/auth';
import { Notify } from '@manager-showcase/admin/ui';
import type { WarrantyClaimStatus } from '@manager-showcase/shared/contracts';
import {
  AftersalesApi,
  MaintenanceSchedule,
  Warranty,
} from '../../core/aftersales-api';
import {
  CLAIM_STATUS,
  MAINTENANCE_STATUS,
  ORDER_STATUS,
  ORDER_TYPE,
  WARRANTY_KIND,
  cpf,
  day,
  daysUntil,
  money,
} from './aftersales-labels';

/** Venda: dados do veículo, garantias com acionamentos e agenda de revisões. */
@Component({
  selector: 'sa-sale-page',
  imports: [
    FormsModule,
    RouterLink,
    MatButtonModule,
    MatIconModule,
    MatCheckboxModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .back {
      justify-self: start;
      margin-bottom: -12px;
    }
    .info {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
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
    .claim-form {
      display: grid;
      gap: 8px;
      width: 100%;
      padding: 12px;
      border-radius: var(--sa-radius);
      background: var(--sa-bg);
    }
    .claims {
      width: 100%;
      margin: 0;
      padding: 0 0 0 16px;
    }
    .claims li {
      margin: 6px 0;
    }
    .claims mat-form-field {
      width: 180px;
    }
    .edit {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
      gap: 0 12px;
    }
  `,
  template: `
    <section class="page">
      <a mat-button class="back" routerLink="/vendas"
        ><mat-icon fontSet="material-symbols-outlined">arrow_back</mat-icon
        >Vendas</a
      >

      @if (sale.error()) {
        <p class="panel">{{ message(sale.error()) }}</p>
      } @else if (sale.value(); as s) {
        <header class="page-header">
          <div>
            <h1>{{ s.vehicleName }}</h1>
            <a class="sub" [routerLink]="['/clientes', s.customer.id]"
              >{{ s.customer.name }} · CPF {{ cpf(s.customer.document) }}</a
            >
          </div>
          <div class="actions">
            <button mat-stroked-button type="button" (click)="newOrder()">
              Abrir OS
            </button>
            @if (isAdmin()) {
              <button mat-button type="button" (click)="remove()">
                Apagar venda
              </button>
            }
          </div>
        </header>

        <div class="panel">
          <dl class="info">
            <div>
              <dt>Data</dt>
              <dd>{{ day(s.soldAt) }}</dd>
            </div>
            <div>
              <dt>Valor</dt>
              <dd>{{ money(s.total) }}</dd>
            </div>
            <div>
              <dt>Cor</dt>
              <dd>{{ s.colorName ?? '—' }}</dd>
            </div>
            <div>
              <dt>Nota fiscal</dt>
              <dd>{{ s.invoiceNumber ?? '—' }}</dd>
            </div>
          </dl>
          @if (s.configuration; as c) {
            @if (c.items.length) {
              <p class="sub">
                Itens do orçamento:
                @for (item of c.items; track item.id; let last = $last) {
                  {{ item.name }} ({{ money(item.price) }}){{
                    last ? '' : ', '
                  }}
                }
              </p>
            }
          }
          <h2>Identificação</h2>
          <div class="edit">
            <mat-form-field>
              <mat-label>Chassi</mat-label>
              <input matInput [(ngModel)]="vin" />
            </mat-form-field>
            <mat-form-field>
              <mat-label>Placa</mat-label>
              <input matInput [(ngModel)]="plate" />
            </mat-form-field>
            <mat-form-field>
              <mat-label>Série da bateria</mat-label>
              <input matInput [(ngModel)]="battery" />
            </mat-form-field>
            <mat-form-field>
              <mat-label>Nota fiscal</mat-label>
              <input matInput [(ngModel)]="invoice" />
            </mat-form-field>
          </div>
          <button
            mat-stroked-button
            type="button"
            [disabled]="busy()"
            (click)="saveIds()"
          >
            Salvar identificação
          </button>
        </div>

        <div class="panel">
          <h2>Garantias</h2>
          @for (w of s.warranties; track w.id) {
            <div class="row-item">
              <div class="row-main">
                <strong>{{ kinds[w.kind] }}</strong>
                <span class="sub">
                  {{ day(w.startsAt) }} a {{ day(w.endsAt) }} ·
                  {{ expiredText(w) }}
                </span>
              </div>
              <div class="row-actions">
                @if (!expired(w)) {
                  <button
                    mat-stroked-button
                    type="button"
                    (click)="claiming.set(claiming() === w.id ? null : w.id)"
                  >
                    Acionar garantia
                  </button>
                }
              </div>
              @if (claiming() === w.id) {
                <div class="claim-form">
                  <mat-form-field>
                    <mat-label>O que aconteceu?</mat-label>
                    <textarea
                      matInput
                      rows="2"
                      [(ngModel)]="claimText"
                    ></textarea>
                  </mat-form-field>
                  <mat-checkbox [(ngModel)]="claimOrder"
                    >Abrir OS de garantia</mat-checkbox
                  >
                  <div>
                    <button
                      mat-flat-button
                      type="button"
                      [disabled]="busy()"
                      (click)="claim(w)"
                    >
                      Registrar acionamento
                    </button>
                  </div>
                </div>
              }
              @if (w.claims.length) {
                <ul class="claims">
                  @for (c of w.claims; track c.id) {
                    <li>
                      <span [class]="'chip ' + claimStatus[c.status].tone">{{
                        claimStatus[c.status].label
                      }}</span>
                      {{ c.description }}
                      <span class="sub">({{ day(c.openedAt) }})</span>
                      <mat-form-field subscriptSizing="dynamic">
                        <mat-select
                          [value]="c.status"
                          (selectionChange)="
                            claimStatusChange(c.id, $event.value)
                          "
                        >
                          @for (st of claimStatuses; track st) {
                            <mat-option [value]="st">{{
                              claimStatus[st].label
                            }}</mat-option>
                          }
                        </mat-select>
                      </mat-form-field>
                    </li>
                  }
                </ul>
              }
            </div>
          } @empty {
            <p class="muted">
              Sem garantia registrada. Os prazos vêm da ficha técnica do veículo
              (Garantia do veículo e da bateria).
            </p>
          }
        </div>

        <div class="panel">
          <h2>Revisões</h2>
          @for (m of s.maintenance; track m.id) {
            <div class="row-item">
              <div class="row-main">
                <span>
                  <span [class]="'chip ' + statuses[m.status].tone">{{
                    statuses[m.status].label
                  }}</span>
                  <strong> {{ m.title }}</strong>
                </span>
                <span class="sub">
                  {{ m.dueAt ? 'Prevista para ' + day(m.dueAt) : '' }}
                  {{ m.dueKm ? '· ' + m.dueKm + ' km' : '' }}
                  {{
                    m.scheduledFor ? '· agendada ' + day(m.scheduledFor) : ''
                  }}
                  {{ m.estimatedPrice ? '· ' + money(m.estimatedPrice) : '' }}
                </span>
              </div>
              <div class="row-actions">
                @if (m.serviceOrderId) {
                  <a mat-button [routerLink]="['/oficina', m.serviceOrderId]"
                    >Ver OS</a
                  >
                } @else if (m.status !== 'DONE' && m.status !== 'MISSED') {
                  <button
                    mat-stroked-button
                    type="button"
                    (click)="openOrder(m)"
                  >
                    Abrir OS da revisão
                  </button>
                }
              </div>
            </div>
          } @empty {
            <p class="muted">
              O modelo não tem plano de manutenção. Cadastre em Veículos › Plano
              de manutenção para as próximas vendas.
            </p>
          }
        </div>

        <div class="panel">
          <h2>Ordens de serviço</h2>
          @for (o of s.serviceOrders; track o.id) {
            <div class="row-item">
              <a [routerLink]="['/oficina', o.id]"
                ><strong>OS nº {{ o.number }}</strong> · {{ types[o.type] }}</a
              >
              <span [class]="'chip ' + orderStatus[o.status].tone">{{
                orderStatus[o.status].label
              }}</span>
            </div>
          } @empty {
            <p class="muted">Nenhuma OS para esta moto.</p>
          }
        </div>
      } @else {
        <p class="muted">Carregando…</p>
      }
    </section>
  `,
})
export class SalePage {
  private readonly api = inject(AftersalesApi);
  private readonly notify = inject(Notify);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthStore);

  /** Parâmetro de rota :id. */
  readonly id = input.required<string>();

  protected readonly sale = resource({
    params: () => this.id(),
    loader: async ({ params }) => {
      const sale = await this.api.sale(params);
      this.vin = sale.vin ?? '';
      this.plate = sale.plate ?? '';
      this.battery = sale.batterySerial ?? '';
      this.invoice = sale.invoiceNumber ?? '';
      return sale;
    },
  });

  protected readonly isAdmin = computed(
    () => this.auth.activeTenant()?.role === 'STORE_ADMIN',
  );
  protected readonly busy = signal(false);
  protected readonly claiming = signal<string | null>(null);
  protected claimText = '';
  protected claimOrder = true;
  protected vin = '';
  protected plate = '';
  protected battery = '';
  protected invoice = '';

  protected readonly cpf = cpf;
  protected readonly day = day;
  protected readonly money = money;
  protected readonly kinds = WARRANTY_KIND;
  protected readonly statuses = MAINTENANCE_STATUS;
  protected readonly claimStatus = CLAIM_STATUS;
  protected readonly claimStatuses = Object.keys(
    CLAIM_STATUS,
  ) as WarrantyClaimStatus[];
  protected readonly orderStatus = ORDER_STATUS;
  protected readonly types = ORDER_TYPE;

  protected expired(w: Warranty): boolean {
    return (daysUntil(w.endsAt) ?? 0) < 0;
  }

  protected expiredText(w: Warranty): string {
    const days = daysUntil(w.endsAt) ?? 0;
    return days < 0
      ? 'vencida'
      : days === 0
        ? 'vence hoje'
        : `faltam ${days} dias`;
  }

  private async run(
    action: () => Promise<unknown>,
    done: string,
  ): Promise<void> {
    this.busy.set(true);
    try {
      await action();
      this.notify.success(done);
      this.sale.reload();
    } catch (error) {
      this.notify.error(error);
    } finally {
      this.busy.set(false);
    }
  }

  protected saveIds(): Promise<void> {
    const blank = (value: string) => value.trim() || null;
    return this.run(
      () =>
        this.api.updateSale(this.id(), {
          vin: blank(this.vin),
          plate: blank(this.plate),
          batterySerial: blank(this.battery),
          invoiceNumber: blank(this.invoice),
        }),
      'Identificação salva',
    );
  }

  protected claim(w: Warranty): Promise<void> {
    if (this.claimText.trim().length < 3) {
      this.notify.error(null, 'Descreva o problema.');
      return Promise.resolve();
    }
    return this.run(async () => {
      await this.api.createClaim(w.id, {
        description: this.claimText.trim(),
        openServiceOrder: this.claimOrder,
      });
      this.claimText = '';
      this.claiming.set(null);
    }, 'Garantia acionada');
  }

  protected claimStatusChange(
    id: string,
    status: WarrantyClaimStatus,
  ): Promise<void> {
    return this.run(
      () => this.api.updateClaim(id, { status }),
      'Acionamento atualizado',
    );
  }

  protected async openOrder(m: MaintenanceSchedule): Promise<void> {
    try {
      const order = await this.api.openMaintenanceOrder(m.id);
      this.notify.success(`OS nº ${order.number} aberta`);
      await this.router.navigate(['/oficina', order.id]);
    } catch (error) {
      this.notify.error(error);
    }
  }

  protected newOrder(): void {
    const s = this.sale.value();
    if (s)
      void this.router.navigate(['/oficina/nova'], {
        queryParams: { cliente: s.customer.id, venda: s.id },
      });
  }

  protected async remove(): Promise<void> {
    if (!confirm('Apagar esta venda, as garantias e as revisões dela?')) return;
    try {
      await this.api.deleteSale(this.id());
      this.notify.success('Venda apagada');
      await this.router.navigate(['/vendas']);
    } catch (error) {
      this.notify.error(error);
    }
  }

  protected readonly message = (error: unknown) => errorMessage(error);
}

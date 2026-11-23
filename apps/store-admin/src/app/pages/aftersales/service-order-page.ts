import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  resource,
  signal,
} from '@angular/core';
import {
  FormArray,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { RouterLink } from '@angular/router';
import { errorMessage } from '@manager-showcase/admin/auth';
import { Notify } from '@manager-showcase/admin/ui';
import type {
  ServiceItemKind,
  ServiceOrderStatus,
} from '@manager-showcase/shared/contracts';
import { AftersalesApi, ServiceOrder } from '../../core/aftersales-api';
import {
  ORDER_NEXT,
  ORDER_STATUS,
  ORDER_TYPE,
  cpf,
  day,
  money,
  phone,
  whatsapp,
} from './aftersales-labels';

const NUMBER = Validators.pattern(/^\s*\d+([.,]\d{1,2})?\s*$/);
const toNumber = (value: string) => Number(value.trim().replace(',', '.') || 0);
const asText = (value: string) => value.replace('.', ',');

/** OS: relato, diagnóstico, peças e mão de obra, status e impressão. */
@Component({
  selector: 'sa-service-order-page',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatSelectModule,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .back {
      justify-self: start;
      margin-bottom: -12px;
    }
    .title {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 12px;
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
    .full {
      width: 100%;
    }
    .item {
      display: grid;
      grid-template-columns: 140px minmax(0, 1fr) 90px 130px 110px auto;
      gap: 8px;
      align-items: start;
    }
    .line-total {
      padding-top: 18px;
      text-align: right;
      font-variant-numeric: tabular-nums;
    }
    .total {
      display: flex;
      justify-content: flex-end;
      gap: 16px;
      margin-top: 8px;
      font-size: 20px;
      font-weight: 700;
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }
    @media (max-width: 1180px) {
      .item {
        grid-template-columns: 130px 80px minmax(0, 1fr) 100px auto;
      }
      .item mat-form-field:nth-child(2) {
        grid-column: 1 / -1;
        grid-row: 1;
      }
    }
    @media (max-width: 560px) {
      .item {
        grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
      }
      .line-total {
        padding-top: 0;
      }
    }
  `,
  template: `
    <section class="page">
      <a mat-button class="back no-print" routerLink="/oficina"
        ><mat-icon fontSet="material-symbols-outlined">arrow_back</mat-icon
        >Oficina</a
      >

      @if (order.error()) {
        <p class="panel">{{ message(order.error()) }}</p>
      } @else if (order.value(); as o) {
        <header class="page-header">
          <div class="title">
            <h1>OS nº {{ o.number }}</h1>
            <span [class]="'chip ' + labels[o.status].tone">{{
              labels[o.status].label
            }}</span>
            <span class="sub"
              >{{ types[o.type] }} · aberta em {{ day(o.openedAt) }}</span
            >
          </div>
          <div class="actions no-print">
            @for (next of nextSteps(); track next) {
              <button
                mat-stroked-button
                type="button"
                [disabled]="busy()"
                (click)="changeStatus(next)"
              >
                {{ actionLabel(next) }}
              </button>
            }
            @if (readyLink(); as url) {
              <a mat-stroked-button [href]="url" target="_blank" rel="noopener"
                >Avisar no WhatsApp</a
              >
            }
            <button mat-button type="button" (click)="print()">
              <mat-icon fontSet="material-symbols-outlined">print</mat-icon>
              Imprimir
            </button>
          </div>
        </header>

        <div class="panel">
          <dl class="info">
            <div>
              <dt>Cliente</dt>
              <dd>
                <a [routerLink]="['/clientes', o.customer.id]">{{
                  o.customer.name
                }}</a>
              </dd>
            </div>
            <div>
              <dt>CPF</dt>
              <dd>{{ cpf(o.customer.document) }}</dd>
            </div>
            <div>
              <dt>Telefone</dt>
              <dd>{{ phone(o.customer.phone) ?? '—' }}</dd>
            </div>
            <div>
              <dt>Moto</dt>
              <dd>
                @if (o.sale) {
                  <a [routerLink]="['/vendas', o.sale.id]">{{
                    o.sale.vehicleName
                  }}</a>
                } @else {
                  —
                }
              </dd>
            </div>
            <div>
              <dt>Placa / chassi</dt>
              <dd>{{ o.sale?.plate ?? '—' }} / {{ o.sale?.vin ?? '—' }}</dd>
            </div>
            <div>
              <dt>Quilometragem</dt>
              <dd>{{ o.odometerKm !== null ? o.odometerKm + ' km' : '—' }}</dd>
            </div>
          </dl>
        </div>

        <form class="panel" [formGroup]="form" (ngSubmit)="saveAll()">
          <h2>Serviço</h2>
          <mat-form-field class="full">
            <mat-label>Relato do cliente</mat-label>
            <textarea matInput rows="3" formControlName="complaint"></textarea>
          </mat-form-field>
          <mat-form-field class="full">
            <mat-label>Diagnóstico</mat-label>
            <textarea matInput rows="3" formControlName="diagnosis"></textarea>
          </mat-form-field>
          <div class="form-grid">
            <mat-form-field>
              <mat-label>Quilometragem</mat-label>
              <input
                matInput
                formControlName="odometerKm"
                inputmode="numeric"
              />
            </mat-form-field>
          </div>
          <mat-form-field class="full">
            <mat-label>Observações internas</mat-label>
            <textarea matInput rows="2" formControlName="notes"></textarea>
          </mat-form-field>

          <h2>Peças e mão de obra</h2>
          <div formArrayName="items">
            @for (item of items.controls; track item; let i = $index) {
              <div class="item" [formGroupName]="i">
                <mat-form-field>
                  <mat-label>Tipo</mat-label>
                  <mat-select formControlName="kind">
                    <mat-option value="PART">Peça</mat-option>
                    <mat-option value="LABOR">Mão de obra</mat-option>
                  </mat-select>
                </mat-form-field>
                <mat-form-field>
                  <mat-label>Descrição</mat-label>
                  <input matInput formControlName="description" />
                </mat-form-field>
                <mat-form-field>
                  <mat-label>Qtd.</mat-label>
                  <input
                    matInput
                    formControlName="quantity"
                    inputmode="decimal"
                  />
                </mat-form-field>
                <mat-form-field>
                  <mat-label>Valor unit. (R$)</mat-label>
                  <input
                    matInput
                    formControlName="unitPrice"
                    inputmode="decimal"
                  />
                </mat-form-field>
                <span class="line-total">{{ money(lineTotal(i)) }}</span>
                <button
                  mat-icon-button
                  type="button"
                  class="no-print"
                  [attr.aria-label]="'Remover item ' + (i + 1)"
                  (click)="items.removeAt(i)"
                >
                  <mat-icon fontSet="material-symbols-outlined">close</mat-icon>
                </button>
              </div>
            }
          </div>
          @if (editable()) {
            <button
              mat-button
              type="button"
              class="no-print"
              (click)="addItem()"
            >
              + Adicionar item
            </button>
          }
          <div class="total">
            <span>Total</span>
            <span>{{ money(total()) }}</span>
          </div>
          @if (editable()) {
            <div class="actions no-print">
              <button mat-flat-button type="submit" [disabled]="busy()">
                {{ busy() ? 'Salvando…' : 'Salvar OS' }}
              </button>
            </div>
          }
        </form>
      } @else {
        <p class="muted">Carregando…</p>
      }
    </section>
  `,
})
export class ServiceOrderPage {
  private readonly api = inject(AftersalesApi);
  private readonly notify = inject(Notify);
  private readonly fb = inject(NonNullableFormBuilder);

  /** Parâmetro de rota :id. */
  readonly id = input.required<string>();

  protected readonly labels = ORDER_STATUS;
  protected readonly types = ORDER_TYPE;
  protected readonly cpf = cpf;
  protected readonly phone = phone;
  protected readonly day = day;
  protected readonly money = money;
  protected readonly busy = signal(false);
  /** Muda a cada edição dos itens, para recalcular o total. */
  private readonly revision = signal(0);

  protected readonly form = this.fb.group({
    complaint: ['', [Validators.required, Validators.minLength(3)]],
    diagnosis: [''],
    notes: [''],
    odometerKm: ['', Validators.pattern(/^\s*\d*\s*$/)],
    items: this.fb.array<ReturnType<ServiceOrderPage['itemGroup']>>([]),
  });

  protected readonly order = resource({
    params: () => this.id(),
    loader: async ({ params }) => {
      const order = await this.api.serviceOrder(params);
      this.fill(order);
      return order;
    },
  });

  protected readonly editable = computed(() => {
    const status = this.order.value()?.status;
    return !!status && status !== 'DELIVERED' && status !== 'CANCELED';
  });
  protected readonly nextSteps = computed(
    () => ORDER_NEXT[this.order.value()?.status ?? 'DELIVERED'],
  );
  protected readonly readyLink = computed(() => {
    const o = this.order.value();
    if (!o || o.status !== 'READY') return null;
    return whatsapp(
      o.customer.phone,
      `Olá, ${o.customer.name.split(' ')[0]}! Sua moto (OS nº ${o.number}) está pronta para retirada. Total: ${money(o.total)}.`,
    );
  });
  protected readonly total = computed(() => {
    this.revision();
    return this.items.controls.reduce(
      (sum, _, i) => sum + this.lineTotal(i),
      0,
    );
  });

  constructor() {
    this.form.controls.items.valueChanges.subscribe(() =>
      this.revision.update((n) => n + 1),
    );
  }

  protected get items(): FormArray<ReturnType<ServiceOrderPage['itemGroup']>> {
    return this.form.controls.items;
  }

  private itemGroup(
    kind: ServiceItemKind = 'LABOR',
    description = '',
    quantity = '1',
    unitPrice = '',
  ) {
    return this.fb.group({
      kind: [kind],
      description: [
        description,
        [Validators.required, Validators.minLength(2)],
      ],
      quantity: [quantity, [Validators.required, NUMBER]],
      unitPrice: [unitPrice, [Validators.required, NUMBER]],
    });
  }

  private fill(o: ServiceOrder): void {
    this.form.patchValue({
      complaint: o.complaint,
      diagnosis: o.diagnosis ?? '',
      notes: o.notes ?? '',
      odometerKm: o.odometerKm === null ? '' : String(o.odometerKm),
    });
    this.items.clear({ emitEvent: false });
    for (const item of o.items) {
      this.items.push(
        this.itemGroup(
          item.kind,
          item.description,
          asText(item.quantity),
          asText(item.unitPrice),
        ),
        {
          emitEvent: false,
        },
      );
    }
    if (o.status === 'DELIVERED' || o.status === 'CANCELED')
      this.form.disable({ emitEvent: false });
    else this.form.enable({ emitEvent: false });
    this.revision.update((n) => n + 1);
  }

  protected lineTotal(index: number): number {
    const v = this.items.at(index)?.getRawValue();
    return v
      ? Math.round(toNumber(v.quantity) * toNumber(v.unitPrice) * 100) / 100
      : 0;
  }

  protected addItem(): void {
    this.items.push(this.itemGroup());
  }

  protected actionLabel(next: ServiceOrderStatus): string {
    return (
      {
        IN_PROGRESS: 'Iniciar serviço',
        WAITING_PARTS: 'Aguardando peças',
        READY: 'Marcar como pronta',
        DELIVERED: 'Entregar ao cliente',
        CANCELED: 'Cancelar OS',
        OPEN: 'Reabrir',
      } satisfies Record<ServiceOrderStatus, string>
    )[next];
  }

  protected async saveAll(): Promise<boolean> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.notify.error(null, 'Revise os campos destacados.');
      return false;
    }
    const v = this.form.getRawValue();
    this.busy.set(true);
    try {
      await this.api.updateServiceOrder(this.id(), {
        complaint: v.complaint.trim(),
        diagnosis: v.diagnosis.trim() || null,
        notes: v.notes.trim() || null,
        odometerKm: v.odometerKm.trim() ? Number(v.odometerKm) : null,
      });
      const order = await this.api.saveServiceOrderItems(
        this.id(),
        v.items.map((item) => ({
          kind: item.kind,
          description: item.description.trim(),
          quantity: toNumber(item.quantity),
          unitPrice: toNumber(item.unitPrice),
        })),
      );
      this.order.set(order);
      this.fill(order);
      this.notify.success('OS salva');
      return true;
    } catch (error) {
      this.notify.error(error);
      return false;
    } finally {
      this.busy.set(false);
    }
  }

  protected async changeStatus(status: ServiceOrderStatus): Promise<void> {
    if (status === 'CANCELED' && !confirm('Cancelar esta OS?')) return;
    // Salva as edições antes de mudar o status (depois de entregue, trava).
    if (this.editable() && this.form.dirty && !(await this.saveAll())) return;
    this.busy.set(true);
    try {
      const order = await this.api.updateServiceOrderStatus(this.id(), status);
      this.order.set(order);
      this.fill(order);
      this.notify.success(
        status === 'READY' && order.customer.email
          ? 'Pronta: o cliente foi avisado por e-mail'
          : `Status: ${ORDER_STATUS[status].label}`,
      );
    } catch (error) {
      this.notify.error(error);
    } finally {
      this.busy.set(false);
    }
  }

  protected print(): void {
    window.print();
  }

  protected readonly message = (error: unknown) => errorMessage(error);
}

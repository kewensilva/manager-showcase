import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  resource,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  NonNullableFormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { Router, RouterLink } from '@angular/router';
import { Notify } from '@manager-showcase/admin/ui';
import { debounceTime } from 'rxjs';
import {
  AftersalesApi,
  CustomerSummary,
  SaleInput,
} from '../../core/aftersales-api';
import { StoreApi } from '../../core/store-api';
import { cpf, money } from './aftersales-labels';
import {
  CustomerFields,
  customerGroup,
  customerInput,
} from './customer-fields';

const MONEY = Validators.pattern(/^\s*\d+([.,]\d{1,2})?\s*$/);
const today = () => new Date().toISOString().slice(0, 10);

/**
 * Registrar venda, direto ou a partir de um contato (?lead=). Ao salvar, a
 * API cria as garantias e a agenda de revisões do modelo.
 */
@Component({
  selector: 'sa-sale-form-page',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatAutocompleteModule,
    MatButtonModule,
    MatIconModule,
    MatButtonToggleModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    CustomerFields,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .back {
      justify-self: start;
      margin-bottom: -12px;
    }
    .full {
      width: 100%;
    }
    .picked {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 12px 14px;
      border-radius: var(--sa-radius);
      background: var(--sa-accent-soft);
    }
    .quote {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto;
      gap: 4px 16px;
      margin: 0 0 16px;
    }
    .quote dd {
      margin: 0;
      text-align: right;
    }
    mat-button-toggle-group {
      margin-bottom: 16px;
    }
    .actions {
      display: flex;
      justify-content: flex-end;
    }
  `,
  template: `
    <section class="page">
      <a mat-button class="back" [routerLink]="leadId() ? '/leads' : '/vendas'"
        ><mat-icon fontSet="material-symbols-outlined">arrow_back</mat-icon
        >Voltar</a
      >
      <header class="page-header"><h1>Registrar venda</h1></header>

      @if (origin.value(); as l) {
        <div class="panel">
          <h2>Contato de origem</h2>
          <p>
            <strong>{{ l.name }}</strong>
            @if (l.product) {
              · interesse em {{ l.product.name }}
            }
          </p>
          @if (l.configuration; as c) {
            <dl class="quote">
              @if (c.color) {
                <dt>Cor {{ c.color.name }}</dt>
                <dd>{{ money(c.color.priceDelta) }}</dd>
              }
              @for (item of c.items; track item.id) {
                <dt>{{ item.name }}</dt>
                <dd>{{ money(item.price) }}</dd>
              }
              <dt><strong>Orçamento</strong></dt>
              <dd>
                <strong>{{ money(c.total ?? c.extrasTotal) }}</strong>
              </dd>
            </dl>
            <p class="sub">
              Garantia estendida e demais serviços do orçamento entram na venda.
            </p>
          }
        </div>
      }

      <div class="panel">
        <h2>Cliente</h2>
        @if (customer(); as c) {
          <div class="picked">
            <span
              ><strong>{{ c.name }}</strong> · CPF {{ cpf(c.document) }}</span
            >
            <button mat-button type="button" (click)="customer.set(null)">
              Trocar
            </button>
          </div>
        } @else {
          <mat-button-toggle-group
            [value]="mode()"
            (change)="mode.set($event.value)"
            aria-label="Cliente"
          >
            <mat-button-toggle value="existing"
              >Cliente cadastrado</mat-button-toggle
            >
            <mat-button-toggle value="new">Novo cliente</mat-button-toggle>
          </mat-button-toggle-group>
          @if (mode() === 'existing') {
            <mat-form-field class="full">
              <mat-label>Buscar por nome ou CPF</mat-label>
              <input
                matInput
                [formControl]="customerSearch"
                [matAutocomplete]="auto"
              />
              <mat-autocomplete
                #auto="matAutocomplete"
                [displayWith]="displayNothing"
                (optionSelected)="customer.set($event.option.value)"
              >
                @for (c of matches.value()?.items ?? []; track c.id) {
                  <mat-option [value]="c">
                    {{ c.name }} · {{ cpf(c.document) }}
                  </mat-option>
                }
              </mat-autocomplete>
            </mat-form-field>
          } @else {
            <sa-customer-fields [group]="newCustomer" />
          }
        }
      </div>

      <form class="panel" [formGroup]="form" (ngSubmit)="save()">
        <h2>Veículo e venda</h2>
        <div class="form-grid">
          <mat-form-field>
            <mat-label>Veículo do catálogo</mat-label>
            <mat-select formControlName="productId">
              <mat-option value="">Outro (digitar o nome)</mat-option>
              @for (p of products.value()?.items ?? []; track p.id) {
                <mat-option [value]="p.id">{{ p.name }}</mat-option>
              }
            </mat-select>
            <mat-hint
              >Garantias e revisões vêm da ficha e do plano do modelo</mat-hint
            >
          </mat-form-field>
          @if (!form.value.productId) {
            <mat-form-field>
              <mat-label>Nome do veículo</mat-label>
              <input matInput formControlName="vehicleName" />
            </mat-form-field>
          }
          <mat-form-field>
            <mat-label>Cor</mat-label>
            <input matInput formControlName="colorName" />
          </mat-form-field>
          <mat-form-field>
            <mat-label>Chassi</mat-label>
            <input matInput formControlName="vin" />
          </mat-form-field>
          <mat-form-field>
            <mat-label>Placa</mat-label>
            <input matInput formControlName="plate" />
          </mat-form-field>
          <mat-form-field>
            <mat-label>Nº de série da bateria</mat-label>
            <input matInput formControlName="batterySerial" />
          </mat-form-field>
          <mat-form-field>
            <mat-label>Data da venda</mat-label>
            <input matInput type="date" formControlName="soldAt" />
          </mat-form-field>
          <mat-form-field>
            <mat-label>Nota fiscal</mat-label>
            <input matInput formControlName="invoiceNumber" />
          </mat-form-field>
          <mat-form-field>
            <mat-label>Valor total (R$)</mat-label>
            <input matInput formControlName="total" inputmode="decimal" />
          </mat-form-field>
        </div>
        <mat-form-field class="full">
          <mat-label>Observações</mat-label>
          <textarea matInput rows="2" formControlName="notes"></textarea>
        </mat-form-field>
        <div class="actions">
          <button mat-flat-button type="submit" [disabled]="busy()">
            {{ busy() ? 'Salvando…' : 'Registrar venda' }}
          </button>
        </div>
      </form>
    </section>
  `,
})
export class SaleFormPage {
  private readonly api = inject(AftersalesApi);
  private readonly store = inject(StoreApi);
  private readonly notify = inject(Notify);
  private readonly router = inject(Router);
  private readonly fb = inject(NonNullableFormBuilder);

  /** ?lead= (contato de origem) e ?cliente= (cliente já escolhido). */
  readonly lead = input<string | undefined>(undefined);
  readonly cliente = input<string | undefined>(undefined);
  protected readonly leadId = computed(() => this.lead());

  protected readonly cpf = cpf;
  protected readonly money = money;
  protected readonly mode = signal<'existing' | 'new'>('existing');
  protected readonly customer = signal<Pick<
    CustomerSummary,
    'id' | 'name' | 'document'
  > | null>(null);
  protected readonly busy = signal(false);
  protected readonly newCustomer = customerGroup(this.fb);
  protected readonly customerSearch = this.fb.control('');
  private readonly searchTerm = toSignal(
    this.customerSearch.valueChanges.pipe(debounceTime(250)),
  );

  protected readonly form = this.fb.group({
    productId: [''],
    vehicleName: [''],
    colorName: [''],
    vin: ['', Validators.pattern(/^\s*[A-HJ-NPR-Za-hj-npr-z0-9]{8,17}\s*$|^$/)],
    plate: [''],
    batterySerial: [''],
    soldAt: [today(), Validators.required],
    invoiceNumber: [''],
    total: ['', [Validators.required, MONEY]],
    notes: [''],
  });

  protected readonly products = resource({
    loader: () => this.store.products({ page: 1, pageSize: 100 }),
  });
  protected readonly matches = resource({
    params: () => {
      const term = this.searchTerm();
      return typeof term === 'string' && term.trim().length >= 2
        ? term.trim()
        : undefined;
    },
    loader: ({ params }) =>
      this.api.customers({ page: 1, pageSize: 8, search: params }),
  });
  protected readonly origin = resource({
    params: () => this.leadId(),
    loader: ({ params }) => this.store.lead(params),
  });
  private readonly preselected = resource({
    params: () => this.cliente(),
    loader: ({ params }) => this.api.customer(params),
  });

  constructor() {
    // Contato de origem: preenche veículo, cor, valor e dados do novo cliente.
    effect(() => {
      const l = this.origin.value();
      if (!l) return;
      const c = l.configuration;
      this.form.patchValue({
        productId: l.product?.id ?? '',
        colorName: c?.color?.name ?? '',
        total: c?.total ? c.total.replace('.', ',') : '',
      });
      this.mode.set('new');
      this.newCustomer.patchValue({
        name: l.name,
        phone: l.phone ?? '',
        email: l.email ?? '',
      });
    });
    effect(() => {
      const c = this.preselected.value();
      if (c) this.customer.set(c);
    });
    // Sem orçamento, sugere o preço do veículo escolhido.
    effect(() => {
      const id = this.form.controls.productId.value;
      const product = this.products.value()?.items.find((p) => p.id === id);
      if (
        product?.price &&
        !this.form.controls.total.value &&
        !this.origin.value()?.configuration
      ) {
        this.form.controls.total.setValue(product.price.replace('.', ','));
      }
    });
  }

  protected readonly displayNothing = () => '';

  protected async save(): Promise<void> {
    const v = this.form.getRawValue();
    const picked = this.customer();
    const newOne = !picked && this.mode() === 'new';
    if (
      this.form.invalid ||
      (newOne && this.newCustomer.invalid) ||
      (!picked && !newOne)
    ) {
      this.form.markAllAsTouched();
      this.newCustomer.markAllAsTouched();
      this.notify.error(
        null,
        !picked && !newOne
          ? 'Escolha o cliente da venda.'
          : 'Revise os campos destacados.',
      );
      return;
    }
    if (!v.productId && v.vehicleName.trim().length < 2) {
      this.notify.error(
        null,
        'Escolha o veículo do catálogo ou digite o nome.',
      );
      return;
    }
    const blank = (value: string) => value.trim() || null;
    const body: SaleInput = {
      ...(picked
        ? { customerId: picked.id }
        : { customer: customerInput(this.newCustomer) }),
      ...(this.leadId() ? { leadId: this.leadId() } : {}),
      ...(v.productId
        ? { productId: v.productId }
        : { vehicleName: v.vehicleName.trim() }),
      colorName: blank(v.colorName),
      vin: blank(v.vin.toUpperCase()),
      plate: blank(v.plate),
      batterySerial: blank(v.batterySerial),
      soldAt: v.soldAt,
      invoiceNumber: blank(v.invoiceNumber),
      total: Number(v.total.trim().replace(',', '.')),
      notes: blank(v.notes),
    };
    this.busy.set(true);
    try {
      const sale = await this.api.createSale(body);
      this.notify.success(
        `Venda registrada: ${sale.warranties.length} garantia(s) e ${sale.maintenance.length} revisão(ões) criadas`,
      );
      await this.router.navigate(['/vendas', sale.id], { replaceUrl: true });
    } catch (error) {
      this.notify.error(error);
    } finally {
      this.busy.set(false);
    }
  }
}

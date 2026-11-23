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
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { Router, RouterLink } from '@angular/router';
import { Notify } from '@manager-showcase/admin/ui';
import type { ServiceOrderType } from '@manager-showcase/shared/contracts';
import { debounceTime } from 'rxjs';
import { AftersalesApi, CustomerSummary } from '../../core/aftersales-api';
import { ORDER_TYPE, cpf } from './aftersales-labels';

/** Abertura de OS: cliente (e a moto dele), tipo, relato e quilometragem. */
@Component({
  selector: 'sa-service-order-form-page',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatAutocompleteModule,
    MatButtonModule,
    MatIconModule,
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
    .full {
      width: 100%;
    }
    .picked {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      margin-bottom: 16px;
      padding: 12px 14px;
      border-radius: var(--sa-radius);
      background: var(--sa-accent-soft);
    }
    .actions {
      display: flex;
      justify-content: flex-end;
    }
  `,
  template: `
    <section class="page">
      <a mat-button class="back" routerLink="/oficina"
        ><mat-icon fontSet="material-symbols-outlined">arrow_back</mat-icon
        >Oficina</a
      >
      <header class="page-header"><h1>Nova ordem de serviço</h1></header>

      <form class="panel" [formGroup]="form" (ngSubmit)="save()">
        <h2>Cliente</h2>
        @if (customer.value(); as c) {
          <div class="picked">
            <span
              ><strong>{{ c.name }}</strong> · CPF {{ cpf(c.document) }}</span
            >
            <button mat-button type="button" (click)="customerId.set(null)">
              Trocar
            </button>
          </div>
          <mat-form-field class="full">
            <mat-label>Moto</mat-label>
            <mat-select formControlName="saleId">
              <mat-option value="">Não é uma moto vendida pela loja</mat-option>
              @for (s of c.sales; track s.id) {
                <mat-option [value]="s.id">
                  {{ s.vehicleName }}{{ s.plate ? ' · ' + s.plate : '' }}
                </mat-option>
              }
            </mat-select>
          </mat-form-field>
        } @else {
          <mat-form-field class="full">
            <mat-label>Buscar cliente por nome ou CPF</mat-label>
            <input matInput [formControl]="search" [matAutocomplete]="auto" />
            <mat-autocomplete
              #auto="matAutocomplete"
              [displayWith]="displayNothing"
              (optionSelected)="pick($event.option.value)"
            >
              @for (c of matches.value()?.items ?? []; track c.id) {
                <mat-option [value]="c"
                  >{{ c.name }} · {{ cpf(c.document) }}</mat-option
                >
              }
            </mat-autocomplete>
            <mat-hint
              >Cliente novo? Cadastre em Clientes ou registre a venda.</mat-hint
            >
          </mat-form-field>
        }

        <h2>Serviço</h2>
        <div class="form-grid">
          <mat-form-field>
            <mat-label>Tipo</mat-label>
            <mat-select formControlName="type">
              @for (t of types; track t[0]) {
                <mat-option [value]="t[0]">{{ t[1] }}</mat-option>
              }
            </mat-select>
          </mat-form-field>
          <mat-form-field>
            <mat-label>Quilometragem</mat-label>
            <input matInput formControlName="odometerKm" inputmode="numeric" />
          </mat-form-field>
        </div>
        <mat-form-field class="full">
          <mat-label>Relato do cliente</mat-label>
          <textarea matInput rows="3" formControlName="complaint"></textarea>
        </mat-form-field>
        <div class="actions">
          <button mat-flat-button type="submit" [disabled]="busy()">
            {{ busy() ? 'Abrindo…' : 'Abrir OS' }}
          </button>
        </div>
      </form>
    </section>
  `,
})
export class ServiceOrderFormPage {
  private readonly api = inject(AftersalesApi);
  private readonly notify = inject(Notify);
  private readonly router = inject(Router);
  private readonly fb = inject(NonNullableFormBuilder);

  /** ?cliente= e ?venda= vindos da ficha do cliente ou da venda. */
  readonly cliente = input<string | undefined>(undefined);
  readonly venda = input<string | undefined>(undefined);

  protected readonly cpf = cpf;
  protected readonly types = Object.entries(ORDER_TYPE) as [
    ServiceOrderType,
    string,
  ][];
  protected readonly busy = signal(false);
  protected readonly customerId = signal<string | null>(null);
  protected readonly search = this.fb.control('');
  private readonly term = toSignal(
    this.search.valueChanges.pipe(debounceTime(250)),
  );

  protected readonly form = this.fb.group({
    saleId: [''],
    type: ['REPAIR' as ServiceOrderType],
    odometerKm: ['', Validators.pattern(/^\s*\d*\s*$/)],
    complaint: ['', [Validators.required, Validators.minLength(3)]],
  });

  protected readonly matches = resource({
    params: () => {
      const t = this.term();
      return typeof t === 'string' && t.trim().length >= 2
        ? t.trim()
        : undefined;
    },
    loader: ({ params }) =>
      this.api.customers({ page: 1, pageSize: 8, search: params }),
  });
  protected readonly customer = resource({
    params: () => this.customerId() ?? undefined,
    loader: ({ params }) => this.api.customer(params),
  });
  private readonly preset = computed(() => this.cliente());

  constructor() {
    effect(() => {
      const id = this.preset();
      if (id) this.customerId.set(id);
    });
    effect(() => {
      const sale = this.venda();
      if (sale && this.customer.value())
        this.form.controls.saleId.setValue(sale);
    });
  }

  protected readonly displayNothing = () => '';

  protected pick(c: CustomerSummary): void {
    this.customerId.set(c.id);
  }

  protected async save(): Promise<void> {
    const customerId = this.customerId();
    if (!customerId || this.form.invalid) {
      this.form.markAllAsTouched();
      this.notify.error(
        null,
        customerId ? 'Descreva o relato do cliente.' : 'Escolha o cliente.',
      );
      return;
    }
    const v = this.form.getRawValue();
    this.busy.set(true);
    try {
      const order = await this.api.createServiceOrder({
        customerId,
        ...(v.saleId ? { saleId: v.saleId } : {}),
        type: v.type,
        complaint: v.complaint.trim(),
        odometerKm: v.odometerKm.trim() ? Number(v.odometerKm) : null,
      });
      this.notify.success(`OS nº ${order.number} aberta`);
      await this.router.navigate(['/oficina', order.id], { replaceUrl: true });
    } catch (error) {
      this.notify.error(error);
    } finally {
      this.busy.set(false);
    }
  }
}

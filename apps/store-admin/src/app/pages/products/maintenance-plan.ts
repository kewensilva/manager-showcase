import {
  ChangeDetectionStrategy,
  Component,
  effect,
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
import { Notify } from '@manager-showcase/admin/ui';
import { AftersalesApi, MaintenancePlanItem } from '../../core/aftersales-api';

const INT = Validators.pattern(/^\s*\d*\s*$/);
const MONEY = Validators.pattern(/^\s*(\d+([.,]\d{1,2})?)?\s*$/);

/** Sugestão para começar: o que costuma valer para motos elétricas. */
const SUGGESTION = [
  {
    title: 'Revisão de entrega (1.000 km)',
    km: 1000,
    months: 3,
    checklist: 'Aperto geral, Freios, Pneus, Firmware',
  },
  {
    title: 'Revisão 6 meses',
    km: 3000,
    months: 6,
    checklist: 'Bateria, Parte elétrica, Freios, Suspensão',
  },
  {
    title: 'Revisão anual',
    km: 6000,
    months: 12,
    checklist: 'Bateria (saúde), Rolamentos, Freios, Iluminação',
  },
];

/**
 * Plano de manutenção preventiva do modelo. Cada venda registrada ganha a
 * agenda de revisões a partir dele (datas contadas da venda).
 */
@Component({
  selector: 'sa-maintenance-plan',
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .item {
      display: grid;
      grid-template-columns: minmax(0, 1.3fr) 110px 110px 130px auto;
      gap: 8px;
      align-items: start;
    }
    .checklist {
      grid-column: 1 / -2;
    }
    .item + .item {
      padding-top: 8px;
      border-top: 1px solid var(--sa-border);
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      gap: 8px;
      margin-top: 12px;
    }
    @media (max-width: 760px) {
      .item {
        grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
      }
      .checklist {
        grid-column: 1 / -1;
      }
    }
  `,
  template: `
    <form [formGroup]="form" (ngSubmit)="save()">
      <div formArrayName="items">
        @for (item of items.controls; track item; let i = $index) {
          <div class="item" [formGroupName]="i">
            <mat-form-field>
              <mat-label>Revisão</mat-label>
              <input
                matInput
                formControlName="title"
                placeholder="Revisão 1.000 km"
              />
            </mat-form-field>
            <mat-form-field>
              <mat-label>Km</mat-label>
              <input matInput formControlName="km" inputmode="numeric" />
            </mat-form-field>
            <mat-form-field>
              <mat-label>Meses</mat-label>
              <input matInput formControlName="months" inputmode="numeric" />
            </mat-form-field>
            <mat-form-field>
              <mat-label>Preço estimado</mat-label>
              <input
                matInput
                formControlName="estimatedPrice"
                inputmode="decimal"
              />
            </mat-form-field>
            <button
              mat-icon-button
              type="button"
              [attr.aria-label]="'Remover revisão ' + (i + 1)"
              (click)="items.removeAt(i)"
            >
              <mat-icon fontSet="material-symbols-outlined">close</mat-icon>
            </button>
            <mat-form-field class="checklist" subscriptSizing="dynamic">
              <mat-label>O que é verificado (separado por vírgula)</mat-label>
              <input matInput formControlName="checklist" />
            </mat-form-field>
          </div>
        } @empty {
          <p class="muted">
            Sem plano: as vendas deste modelo não terão revisões agendadas.
            <button mat-button type="button" (click)="suggest()">
              Usar sugestão
            </button>
          </p>
        }
      </div>
      <div class="actions">
        <button mat-button type="button" (click)="add()">
          + Adicionar revisão
        </button>
        <button mat-flat-button type="submit" [disabled]="busy()">
          {{ busy() ? 'Salvando…' : 'Salvar plano' }}
        </button>
      </div>
    </form>
  `,
})
export class MaintenancePlan {
  private readonly api = inject(AftersalesApi);
  private readonly notify = inject(Notify);
  private readonly fb = inject(NonNullableFormBuilder);

  readonly productId = input.required<string>();

  protected readonly busy = signal(false);
  protected readonly form = this.fb.group({
    items: this.fb.array<ReturnType<MaintenancePlan['itemGroup']>>([]),
  });
  private readonly plan = resource({
    params: () => this.productId(),
    loader: ({ params }) => this.api.maintenancePlan(params),
  });

  constructor() {
    effect(() => {
      const plan = this.plan.value();
      if (plan) this.fill(plan);
    });
  }

  protected get items(): FormArray<ReturnType<MaintenancePlan['itemGroup']>> {
    return this.form.controls.items;
  }

  private itemGroup(
    title = '',
    km = '',
    months = '',
    price = '',
    checklist = '',
  ) {
    return this.fb.group({
      title: [title, [Validators.required, Validators.minLength(2)]],
      km: [km, INT],
      months: [months, INT],
      estimatedPrice: [price, MONEY],
      checklist: [checklist],
    });
  }

  private fill(plan: MaintenancePlanItem[]): void {
    this.items.clear();
    for (const p of plan) {
      this.items.push(
        this.itemGroup(
          p.title,
          p.km ? String(p.km) : '',
          p.months ? String(p.months) : '',
          p.estimatedPrice ? p.estimatedPrice.replace('.', ',') : '',
          p.checklist.join(', '),
        ),
      );
    }
  }

  protected add(): void {
    this.items.push(this.itemGroup());
  }

  protected suggest(): void {
    for (const s of SUGGESTION) {
      this.items.push(
        this.itemGroup(
          s.title,
          String(s.km),
          String(s.months),
          '',
          s.checklist,
        ),
      );
    }
  }

  protected async save(): Promise<void> {
    const v = this.form.getRawValue().items;
    if (this.form.invalid || v.some((i) => !i.km.trim() && !i.months.trim())) {
      this.form.markAllAsTouched();
      this.notify.error(null, 'Cada revisão precisa de nome e de km ou meses.');
      return;
    }
    const int = (value: string) => (value.trim() ? Number(value) : null);
    this.busy.set(true);
    try {
      const plan = await this.api.saveMaintenancePlan(
        this.productId(),
        v.map((i) => ({
          title: i.title.trim(),
          km: int(i.km),
          months: int(i.months),
          checklist: i.checklist
            .split(',')
            .map((c) => c.trim())
            .filter(Boolean),
          estimatedPrice: i.estimatedPrice.trim()
            ? Number(i.estimatedPrice.trim().replace(',', '.'))
            : null,
        })),
      );
      this.fill(plan);
      this.notify.success(
        'Plano de manutenção salvo (vale para as próximas vendas)',
      );
    } catch (error) {
      this.notify.error(error);
    } finally {
      this.busy.set(false);
    }
  }
}

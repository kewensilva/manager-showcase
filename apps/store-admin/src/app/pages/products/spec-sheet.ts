import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import {
  REGULATORY_INFO,
  SPEC_FIELDS,
  SPEC_GROUPS,
  type SpecField,
  type SpecKey,
  type SpecValues,
  classifyVehicle,
  isSpecColumn,
  specField,
} from '@manager-showcase/shared/vehicle';
import type { Specification, SpecificationInput } from '../../core/store-api';

export type SpecGroup = FormGroup<Record<string, FormControl<string>>>;

function validatorFor(field: SpecField): ValidatorFn[] {
  if (field.kind === 'boolean') return [];
  if (field.kind === 'text') return [Validators.maxLength(field.maxLength)];
  const decimals = field.decimals ? `([.,]\\d{1,${field.decimals}})?` : '';
  return [
    Validators.pattern(new RegExp(`^\\s*\\d+${decimals}\\s*$`)),
    (control) => {
      const n = toNumber(control.value);
      return n !== null && n > field.max ? { max: field.max } : null;
    },
  ];
}

function toNumber(value: string): number | null {
  const text = value.trim().replace(',', '.');
  if (!text) return null;
  const n = Number(text);
  return Number.isFinite(n) ? n : null;
}

/**
 * Um controle (texto) por campo do catálogo. Sim/não usa '' | 'yes' | 'no':
 * o enquadramento distingue "não tem acelerador" de "não informado".
 */
export function buildSpecGroup(): SpecGroup {
  return new FormGroup(
    Object.fromEntries(
      SPEC_FIELDS.map((field) => [
        field.key,
        new FormControl('', {
          nonNullable: true,
          validators: validatorFor(field),
        }),
      ]),
    ),
  );
}

export function fillSpecGroup(
  group: SpecGroup,
  spec: Specification | null,
): void {
  const values: Record<string, unknown> = {
    ...(spec?.details ?? {}),
    batteryKwh: spec?.batteryKwh,
    rangeKm: spec?.rangeKm,
    topSpeedKmh: spec?.topSpeedKmh,
    motorPowerW: spec?.motorPowerW,
    chargingTimeHours: spec?.chargingTimeHours,
    weightKg: spec?.weightKg,
  };
  group.reset(
    Object.fromEntries(
      SPEC_FIELDS.map((field) => {
        const value = values[field.key];
        if (value === null || value === undefined) return [field.key, ''];
        if (field.kind === 'boolean') return [field.key, value ? 'yes' : 'no'];
        return [field.key, String(value)];
      }),
    ),
  );
}

/** Valores do formulário pelas chaves do catálogo (vazio = ausente). */
export function readSpecValues(raw: Record<string, string>): SpecValues {
  const values: SpecValues = {};
  for (const field of SPEC_FIELDS) {
    const text = (raw[field.key] ?? '').trim();
    if (!text) continue;
    if (field.kind === 'boolean') values[field.key] = text === 'yes';
    else if (field.kind === 'text') values[field.key] = text;
    else {
      const n = toNumber(text);
      if (n !== null) values[field.key] = n;
    }
  }
  return values;
}

/** Corpo da API: colunas próprias + `details` completo (substitui o atual). */
export function toSpecificationInput(
  raw: Record<string, string>,
): Omit<SpecificationInput, 'extra'> {
  const values = readSpecValues(raw);
  const column = (key: SpecKey) => (values[key] as number | undefined) ?? null;
  const details = Object.fromEntries(
    Object.entries(values).filter(([key]) => !isSpecColumn(key)),
  );
  return {
    batteryKwh: column('batteryKwh'),
    rangeKm: column('rangeKm'),
    topSpeedKmh: column('topSpeedKmh'),
    motorPowerW: column('motorPowerW'),
    chargingTimeHours: column('chargingTimeHours'),
    weightKg: column('weightKg'),
    details,
  };
}

/**
 * Ficha técnica completa, gerada do catálogo, com o enquadramento na
 * Resolução CONTRAN 996/2023 calculado enquanto o lojista preenche.
 */
@Component({
  selector: 'sa-spec-sheet',
  imports: [
    ReactiveFormsModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    details {
      border-top: 1px solid var(--mat-sys-outline-variant);
    }
    summary {
      display: flex;
      justify-content: space-between;
      gap: 12px;
      padding: 14px 0;
      font-weight: 600;
      cursor: pointer;
    }
    summary span {
      font-weight: 400;
    }
    .form-grid {
      padding-bottom: 8px;
    }
    .regulatory {
      display: grid;
      gap: 6px;
      margin-bottom: 16px;
      padding: 14px 16px;
      border-radius: var(--sa-radius);
      background: var(--mat-sys-secondary-container);
      color: var(--mat-sys-on-secondary-container);
    }
    .regulatory strong {
      font-size: 16px;
    }
    .regulatory p {
      margin: 0;
    }
  `,
  template: `
    <div class="regulatory" aria-live="polite">
      @let c = classification();
      @if (c.class) {
        <strong
          >Enquadramento: {{ info[c.class].label }} ·
          {{ info[c.class].badge }}</strong
        >
        <p>{{ info[c.class].summary }}</p>
        <p class="muted">{{ c.reasons.join(' · ') }}</p>
      } @else {
        <strong>Enquadramento na Resolução CONTRAN 996/2023</strong>
        <p>
          Para a vitrine mostrar se o veículo exige CNH e placa, informe:
          {{ missingLabels() }}.
        </p>
      }
    </div>

    <ng-container [formGroup]="group()">
      @for (g of groups(); track g.key; let first = $first) {
        <details [open]="first || g.key === 'legal'">
          <summary>
            {{ g.label }}
            <span class="muted">{{ g.filled }} de {{ g.fields.length }}</span>
          </summary>
          <div class="form-grid">
            @for (field of g.fields; track field.key) {
              <mat-form-field>
                <mat-label>{{ label(field) }}</mat-label>
                @switch (field.kind) {
                  @case ('boolean') {
                    <mat-select [formControlName]="field.key">
                      <mat-option value="">Não informado</mat-option>
                      <mat-option value="yes">Sim</mat-option>
                      <mat-option value="no">Não</mat-option>
                    </mat-select>
                  }
                  @case ('number') {
                    <input
                      matInput
                      [formControlName]="field.key"
                      [attr.inputmode]="field.decimals ? 'decimal' : 'numeric'"
                    />
                  }
                  @default {
                    <input
                      matInput
                      [formControlName]="field.key"
                      [attr.list]="'sug-' + field.key"
                    />
                    @if (field.suggestions) {
                      <datalist [id]="'sug-' + field.key">
                        @for (s of field.suggestions; track s) {
                          <option [value]="s"></option>
                        }
                      </datalist>
                    }
                  }
                }
                @if (field.hint) {
                  <mat-hint>{{ field.hint }}</mat-hint>
                }
                @if (group().controls[field.key].invalid) {
                  <mat-error>{{ error(field) }}</mat-error>
                }
              </mat-form-field>
            }
          </div>
        </details>
      }
    </ng-container>
  `,
})
export class SpecSheet implements OnInit {
  readonly group = input.required<SpecGroup>();

  protected readonly info = REGULATORY_INFO;
  private readonly destroyRef = inject(DestroyRef);
  private readonly raw = signal<Record<string, string>>({});
  private readonly values = computed(() => readSpecValues(this.raw()));

  ngOnInit(): void {
    const group = this.group();
    this.raw.set(group.getRawValue());
    group.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.raw.set(group.getRawValue()));
  }

  protected readonly classification = computed(() =>
    classifyVehicle(this.values()),
  );

  protected readonly missingLabels = computed(() => {
    const c = this.classification();
    return c.class
      ? ''
      : c.missing.map((key) => specField(key)?.label.toLowerCase()).join(', ');
  });

  protected readonly groups = computed(() => {
    const values = this.values();
    return SPEC_GROUPS.map((group) => {
      const fields = SPEC_FIELDS.filter((f) => f.group === group.key);
      return {
        ...group,
        fields,
        filled: fields.filter((f) => values[f.key] !== undefined).length,
      };
    });
  });

  protected label(field: SpecField): string {
    return field.kind === 'number' && field.unit
      ? `${field.label} (${field.unit})`
      : field.label;
  }

  protected error(field: SpecField): string {
    if (field.kind === 'text') return `Até ${field.maxLength} caracteres`;
    if (field.kind !== 'number') return 'Valor inválido';
    return field.decimals
      ? `Número até ${field.max}, com até ${field.decimals} casa(s) decimal(is)`
      : `Número inteiro até ${field.max}`;
  }
}

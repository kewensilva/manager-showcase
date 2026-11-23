import {
  ChangeDetectionStrategy,
  Component,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import {
  FormArray,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatRadioModule } from '@angular/material/radio';
import { MatSelectModule } from '@angular/material/select';
import { Notify } from '@manager-showcase/admin/ui';
import type {
  AddonKind,
  ServiceType,
} from '@manager-showcase/shared/contracts';
import {
  ProductAddon,
  ProductColor,
  ProductDetail,
  StoreApi,
} from '../../core/store-api';

const MONEY = Validators.pattern(/^\s*\d+([.,]\d{1,2})?\s*$/);
const HEX = Validators.pattern(/^#[0-9A-Fa-f]{6}$/);

const toMoney = (value: string) => Number(value.trim().replace(',', '.') || 0);
const asText = (value: string) => value.replace('.', ',');

export const SERVICE_TYPES: { value: ServiceType; label: string }[] = [
  { value: 'EXTENDED_WARRANTY', label: 'Garantia estendida' },
  { value: 'REGISTRATION', label: 'Emplacamento' },
  { value: 'MAINTENANCE_PLAN', label: 'Plano de revisões' },
  { value: 'OTHER', label: 'Outro serviço' },
];

/**
 * Configurador da vitrine: cores (cada uma pode ter fotos próprias, marcadas
 * na galeria), acessórios e serviços com preço. Salvo separado dos dados do
 * veículo; leads antigos guardam a configuração da época.
 */
@Component({
  selector: 'sa-product-customization',
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatCheckboxModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatRadioModule,
    MatSelectModule,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    h3 {
      margin: 20px 0 8px;
      font-size: 15px;
    }
    .row {
      display: grid;
      grid-template-columns: 44px minmax(0, 1.4fr) 120px 130px auto auto;
      gap: 8px;
      align-items: start;
    }
    .addon {
      display: grid;
      grid-template-columns: 150px minmax(0, 1.4fr) 130px auto;
      gap: 8px;
      align-items: start;
      padding: 12px 0;
      border-top: 1px solid var(--sa-border);
    }
    .addon .wide {
      grid-column: 1 / -1;
      display: grid;
      grid-template-columns: minmax(0, 1fr) 180px 130px auto;
      gap: 8px;
      align-items: center;
    }
    input[type='color'] {
      width: 44px;
      height: 44px;
      margin-top: 6px;
      padding: 0;
      border: 1px solid var(--sa-border);
      border-radius: var(--sa-radius);
      background: none;
      cursor: pointer;
    }
    .default {
      margin-top: 10px;
    }
    .actions {
      display: flex;
      justify-content: flex-end;
      margin-top: 16px;
    }
    @media (max-width: 760px) {
      .row,
      .addon,
      .addon .wide {
        grid-template-columns: minmax(0, 1fr);
      }
    }
  `,
  template: `
    <form [formGroup]="form" (ngSubmit)="save()">
      <h3>Cores</h3>
      <p class="muted">
        A primeira marcada como padrão aparece ao abrir o configurador. Depois
        de salvar, escolha a cor de cada foto na galeria abaixo.
      </p>
      <mat-radio-group
        [value]="defaultIndex()"
        (change)="defaultIndex.set($event.value)"
        aria-label="Cor padrão"
      >
        <div formArrayName="colors">
          @for (color of colors.controls; track color; let i = $index) {
            <div class="row" [formGroupName]="i">
              <input
                type="color"
                [value]="color.value.hex"
                (input)="
                  color.controls.hex.setValue(
                    $any($event.target).value.toUpperCase()
                  )
                "
                [attr.aria-label]="'Amostra da cor ' + (i + 1)"
              />
              <mat-form-field>
                <mat-label>Nome da cor</mat-label>
                <input
                  matInput
                  formControlName="name"
                  placeholder="Grafite fosco"
                />
              </mat-form-field>
              <mat-form-field>
                <mat-label>Código</mat-label>
                <input matInput formControlName="hex" />
              </mat-form-field>
              <mat-form-field>
                <mat-label>Acréscimo (R$)</mat-label>
                <input
                  matInput
                  formControlName="priceDelta"
                  inputmode="decimal"
                />
              </mat-form-field>
              <mat-radio-button class="default" [value]="i"
                >Padrão</mat-radio-button
              >
              <button
                mat-icon-button
                type="button"
                [attr.aria-label]="'Remover cor ' + (i + 1)"
                (click)="removeColor(i)"
              >
                <mat-icon fontSet="material-symbols-outlined">close</mat-icon>
              </button>
            </div>
          }
        </div>
      </mat-radio-group>
      <button mat-button type="button" (click)="addColor()">
        + Adicionar cor
      </button>

      <h3>Acessórios e serviços</h3>
      <p class="muted">
        Itens que o cliente soma ao veículo. Garantia estendida e plano de
        revisões alimentam o pós-venda quando a venda é registrada.
      </p>
      <div formArrayName="addons">
        @for (addon of addons.controls; track addon; let i = $index) {
          <div class="addon" [formGroupName]="i">
            <mat-form-field>
              <mat-label>Tipo</mat-label>
              <mat-select formControlName="kind">
                <mat-option value="ACCESSORY">Acessório</mat-option>
                <mat-option value="SERVICE">Serviço</mat-option>
              </mat-select>
            </mat-form-field>
            <mat-form-field>
              <mat-label>Nome</mat-label>
              <input matInput formControlName="name" placeholder="Baú 30 L" />
            </mat-form-field>
            <mat-form-field>
              <mat-label>Preço (R$)</mat-label>
              <input matInput formControlName="price" inputmode="decimal" />
            </mat-form-field>
            <button
              mat-icon-button
              type="button"
              [attr.aria-label]="'Remover item ' + (i + 1)"
              (click)="addons.removeAt(i)"
            >
              <mat-icon fontSet="material-symbols-outlined">close</mat-icon>
            </button>
            <div class="wide">
              <mat-form-field subscriptSizing="dynamic">
                <mat-label>Descrição (opcional)</mat-label>
                <input matInput formControlName="description" />
              </mat-form-field>
              @if (addon.value.kind === 'SERVICE') {
                <mat-form-field subscriptSizing="dynamic">
                  <mat-label>Serviço</mat-label>
                  <mat-select formControlName="serviceType">
                    @for (t of serviceTypes; track t.value) {
                      <mat-option [value]="t.value">{{ t.label }}</mat-option>
                    }
                  </mat-select>
                </mat-form-field>
                <mat-form-field subscriptSizing="dynamic">
                  <mat-label>Duração (meses)</mat-label>
                  <input
                    matInput
                    formControlName="months"
                    inputmode="numeric"
                  />
                </mat-form-field>
              } @else {
                <span></span><span></span>
              }
              <mat-checkbox formControlName="active">Na vitrine</mat-checkbox>
            </div>
          </div>
        }
      </div>
      <button mat-button type="button" (click)="addAddon()">
        + Adicionar item
      </button>

      <div class="actions">
        <button mat-flat-button type="submit" [disabled]="busy()">
          {{ busy() ? 'Salvando…' : 'Salvar personalização' }}
        </button>
      </div>
    </form>
  `,
})
export class ProductCustomization {
  private readonly api = inject(StoreApi);
  private readonly notify = inject(Notify);
  private readonly fb = inject(NonNullableFormBuilder);

  readonly product = input.required<ProductDetail>();
  readonly changed = output<ProductDetail>();

  protected readonly serviceTypes = SERVICE_TYPES;
  protected readonly busy = signal(false);
  protected readonly defaultIndex = signal(0);

  protected readonly form = this.fb.group({
    colors: this.fb.array<ReturnType<ProductCustomization['colorGroup']>>([]),
    addons: this.fb.array<ReturnType<ProductCustomization['addonGroup']>>([]),
  });

  protected get colors(): FormArray<
    ReturnType<ProductCustomization['colorGroup']>
  > {
    return this.form.controls.colors;
  }

  protected get addons(): FormArray<
    ReturnType<ProductCustomization['addonGroup']>
  > {
    return this.form.controls.addons;
  }

  constructor() {
    // Recarrega só quando o produto muda (não a cada foto enviada).
    let loaded: string | null = null;
    effect(() => {
      const p = this.product();
      const key = `${p.id}:${p.colors.map((c) => c.id).join()}:${p.addons.map((a) => a.id).join()}`;
      if (key === loaded) return;
      loaded = key;
      this.fill(p.colors, p.addons);
    });
  }

  private colorGroup(color?: ProductColor) {
    return this.fb.group({
      id: [color?.id ?? ''],
      name: [
        color?.name ?? '',
        [Validators.required, Validators.maxLength(40)],
      ],
      hex: [color?.hex ?? '#1F2937', [Validators.required, HEX]],
      priceDelta: [color ? asText(color.priceDelta) : '0', MONEY],
    });
  }

  private addonGroup(addon?: ProductAddon) {
    return this.fb.group({
      id: [addon?.id ?? ''],
      kind: [(addon?.kind ?? 'ACCESSORY') as AddonKind],
      serviceType: [(addon?.serviceType ?? 'OTHER') as ServiceType],
      name: [addon?.name ?? '', [Validators.required, Validators.minLength(2)]],
      description: [addon?.description ?? ''],
      price: [addon ? asText(addon.price) : '', [Validators.required, MONEY]],
      months: [
        addon?.months ? String(addon.months) : '',
        Validators.pattern(/^\s*\d{0,3}\s*$/),
      ],
      active: [addon?.active ?? true],
    });
  }

  private fill(colors: ProductColor[], addons: ProductAddon[]): void {
    this.colors.clear();
    for (const color of colors) this.colors.push(this.colorGroup(color));
    this.addons.clear();
    for (const addon of addons) this.addons.push(this.addonGroup(addon));
    this.defaultIndex.set(
      Math.max(
        0,
        colors.findIndex((c) => c.isDefault),
      ),
    );
  }

  protected addColor(): void {
    this.colors.push(this.colorGroup());
  }

  protected removeColor(index: number): void {
    this.colors.removeAt(index);
    const current = this.defaultIndex();
    if (current >= index && current > 0) this.defaultIndex.set(current - 1);
  }

  protected addAddon(): void {
    this.addons.push(this.addonGroup());
  }

  protected async save(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.notify.error(null, 'Revise as cores e os itens destacados.');
      return;
    }
    const v = this.form.getRawValue();
    this.busy.set(true);
    try {
      const product = await this.api.saveCustomization(this.product().id, {
        colors: v.colors.map((c, i) => ({
          ...(c.id ? { id: c.id } : {}),
          name: c.name.trim(),
          hex: c.hex.toUpperCase(),
          priceDelta: toMoney(c.priceDelta),
          isDefault: i === this.defaultIndex(),
        })),
        addons: v.addons.map((a) => ({
          ...(a.id ? { id: a.id } : {}),
          kind: a.kind,
          serviceType: a.kind === 'SERVICE' ? a.serviceType : null,
          name: a.name.trim(),
          description: a.description.trim() || null,
          price: toMoney(a.price),
          months:
            a.kind === 'SERVICE' && a.months.trim() ? Number(a.months) : null,
          active: a.active,
        })),
      });
      this.changed.emit(product);
      this.notify.success('Personalização salva');
    } catch (error) {
      this.notify.error(error);
    } finally {
      this.busy.set(false);
    }
  }
}

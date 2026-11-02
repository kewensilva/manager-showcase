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
import { MatSelectModule } from '@angular/material/select';
import { Router, RouterLink } from '@angular/router';
import { errorMessage } from '@manager-showcase/admin/auth';
import {
  CATEGORY_LABELS,
  Notify,
  STATUS_LABELS,
  StatusBadge,
} from '@manager-showcase/admin/ui';
import type {
  ProductCategory,
  ProductCondition,
  ProductStatus,
} from '@manager-showcase/shared/contracts';
import { ProductDetail, ProductInput, StoreApi } from '../../core/store-api';
import { ProductImages } from './product-images';

/** Campo numérico opcional: vazio vira null; aceita vírgula decimal. */
function toNumber(value: string): number | null {
  const text = value.trim().replace(',', '.');
  if (!text) return null;
  const n = Number(text);
  return Number.isFinite(n) ? n : null;
}

const NUMBER = Validators.pattern(/^\s*\d+([.,]\d+)?\s*$/);
const INTEGER = Validators.pattern(/^\s*\d+\s*$/);

const STATUS_ACTIONS: Record<
  ProductStatus,
  { to: ProductStatus; label: string }[]
> = {
  DRAFT: [
    { to: 'ACTIVE', label: 'Publicar na vitrine' },
    { to: 'ARCHIVED', label: 'Arquivar' },
  ],
  ACTIVE: [
    { to: 'UNAVAILABLE', label: 'Marcar indisponível' },
    { to: 'DRAFT', label: 'Voltar para rascunho' },
    { to: 'ARCHIVED', label: 'Arquivar' },
  ],
  UNAVAILABLE: [
    { to: 'ACTIVE', label: 'Voltar à vitrine' },
    { to: 'ARCHIVED', label: 'Arquivar' },
  ],
  ARCHIVED: [{ to: 'DRAFT', label: 'Desarquivar' }],
};

/**
 * Cadastro e edição de veículo (fluxo "cadastro de produto" da seção 13):
 * dados e especificações → salvar como rascunho → fotos → publicar.
 */
@Component({
  selector: 'sa-product-edit-page',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatButtonModule,
    MatCheckboxModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatSelectModule,
    StatusBadge,
    ProductImages,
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
    .full {
      width: 100%;
    }
    .extra {
      display: grid;
      grid-template-columns: 1fr 1fr auto;
      gap: 8px;
      align-items: start;
    }
    .hint {
      margin: 0 0 12px;
    }
  `,
  template: `
    <section class="page">
      <a mat-button class="back" routerLink="/produtos">← Veículos</a>

      @if (id() && product.error()) {
        <p class="panel">{{ message(product.error()) }}</p>
      } @else if (id() && !product.value()) {
        <p class="muted">Carregando…</p>
      } @else {
        <header class="page-header">
          <div class="title">
            <h1>{{ product.value()?.name ?? 'Novo veículo' }}</h1>
            @if (product.value(); as p) {
              <ui-status kind="product" [value]="p.status" />
            }
          </div>
          <div class="actions">
            @if (publicUrl(); as url) {
              <a mat-stroked-button [href]="url" target="_blank" rel="noopener"
                >Ver na vitrine</a
              >
            }
            @for (action of actions(); track action.to) {
              <button
                mat-stroked-button
                type="button"
                [disabled]="busy()"
                (click)="changeStatus(action.to)"
              >
                {{ action.label }}
              </button>
            }
          </div>
        </header>

        <form [formGroup]="form" (ngSubmit)="save()">
          <div class="panel">
            <h2>Dados do veículo</h2>
            <div class="form-grid">
              <mat-form-field>
                <mat-label>Nome</mat-label>
                <input matInput formControlName="name" />
              </mat-form-field>
              <mat-form-field>
                <mat-label>Categoria</mat-label>
                <mat-select formControlName="category">
                  @for (c of categories; track c[0]) {
                    <mat-option [value]="c[0]">{{ c[1] }}</mat-option>
                  }
                </mat-select>
              </mat-form-field>
              <mat-form-field>
                <mat-label>Marca</mat-label>
                <input matInput formControlName="brand" />
              </mat-form-field>
              <mat-form-field>
                <mat-label>Modelo</mat-label>
                <input matInput formControlName="model" />
              </mat-form-field>
              <mat-form-field>
                <mat-label>Ano</mat-label>
                <input matInput formControlName="year" inputmode="numeric" />
                @if (form.controls.year.invalid) {
                  <mat-error>Ano inválido</mat-error>
                }
              </mat-form-field>
              <mat-form-field>
                <mat-label>Condição</mat-label>
                <mat-select formControlName="condition">
                  <mat-option value="NEW">Novo</mat-option>
                  <mat-option value="USED">Usado</mat-option>
                </mat-select>
              </mat-form-field>
              <mat-form-field>
                <mat-label>Preço (R$)</mat-label>
                <input matInput formControlName="price" inputmode="decimal" />
                <mat-hint>Vazio = "sob consulta"</mat-hint>
                @if (form.controls.price.invalid) {
                  <mat-error>Use apenas números</mat-error>
                }
              </mat-form-field>
              @if (product.value()) {
                <mat-form-field>
                  <mat-label>Endereço na vitrine</mat-label>
                  <input matInput formControlName="slug" />
                  <mat-hint>/veiculos/{{ form.value.slug }}</mat-hint>
                </mat-form-field>
              }
            </div>
            <mat-form-field class="full">
              <mat-label>Descrição</mat-label>
              <textarea
                matInput
                rows="5"
                formControlName="description"
              ></textarea>
            </mat-form-field>
            <mat-checkbox formControlName="featured"
              >Destacar na página inicial da vitrine</mat-checkbox
            >
          </div>

          <div class="panel" formGroupName="spec">
            <h2>Especificações</h2>
            <div class="form-grid">
              <mat-form-field>
                <mat-label>Autonomia (km)</mat-label>
                <input matInput formControlName="rangeKm" inputmode="numeric" />
              </mat-form-field>
              <mat-form-field>
                <mat-label>Velocidade máxima (km/h)</mat-label>
                <input
                  matInput
                  formControlName="topSpeedKmh"
                  inputmode="numeric"
                />
              </mat-form-field>
              <mat-form-field>
                <mat-label>Potência do motor (W)</mat-label>
                <input
                  matInput
                  formControlName="motorPowerW"
                  inputmode="numeric"
                />
              </mat-form-field>
              <mat-form-field>
                <mat-label>Bateria (kWh)</mat-label>
                <input
                  matInput
                  formControlName="batteryKwh"
                  inputmode="decimal"
                />
              </mat-form-field>
              <mat-form-field>
                <mat-label>Recarga (horas)</mat-label>
                <input
                  matInput
                  formControlName="chargingTimeHours"
                  inputmode="decimal"
                />
              </mat-form-field>
              <mat-form-field>
                <mat-label>Peso (kg)</mat-label>
                <input
                  matInput
                  formControlName="weightKg"
                  inputmode="decimal"
                />
              </mat-form-field>
            </div>

            <h2>Outras especificações</h2>
            <div formArrayName="extra">
              @for (item of extra.controls; track item; let i = $index) {
                <div class="extra" [formGroupName]="i">
                  <mat-form-field>
                    <mat-label>Item</mat-label>
                    <input
                      matInput
                      formControlName="label"
                      placeholder="Garantia"
                    />
                  </mat-form-field>
                  <mat-form-field>
                    <mat-label>Valor</mat-label>
                    <input
                      matInput
                      formControlName="value"
                      placeholder="12 meses"
                    />
                  </mat-form-field>
                  <button
                    mat-icon-button
                    type="button"
                    [attr.aria-label]="'Remover item ' + (i + 1)"
                    (click)="extra.removeAt(i)"
                  >
                    <mat-icon fontSet="material-symbols-outlined"
                      >close</mat-icon
                    >
                  </button>
                </div>
              }
            </div>
            <button mat-button type="button" (click)="addExtra()">
              + Adicionar item
            </button>
          </div>

          <div class="actions">
            <button mat-flat-button type="submit" [disabled]="busy()">
              {{
                busy()
                  ? 'Salvando…'
                  : product.value()
                    ? 'Salvar alterações'
                    : 'Salvar rascunho'
              }}
            </button>
          </div>
        </form>

        <div class="panel">
          <h2>Fotos</h2>
          @if (product.value(); as p) {
            <sa-product-images
              [productId]="p.id"
              [images]="p.images"
              (changed)="product.set($event)"
            />
          } @else {
            <p class="muted hint">Salve o rascunho para adicionar fotos.</p>
          }
        </div>
      }
    </section>
  `,
})
export class ProductEditPage {
  private readonly api = inject(StoreApi);
  private readonly notify = inject(Notify);
  private readonly router = inject(Router);
  private readonly fb = inject(NonNullableFormBuilder);

  /** Parâmetro de rota :id (ausente em /produtos/novo). */
  readonly id = input<string>();

  protected readonly categories = Object.entries(CATEGORY_LABELS);
  protected readonly labels = STATUS_LABELS.product;
  protected readonly busy = signal(false);

  protected readonly product = resource({
    params: () => this.id(),
    loader: ({ params }) => this.api.product(params),
  });
  private readonly overview = resource({ loader: () => this.api.overview() });

  protected readonly actions = computed(() => {
    const status = this.product.value()?.status;
    return status ? STATUS_ACTIONS[status] : [];
  });

  protected readonly publicUrl = computed(() => {
    const p = this.product.value();
    const base = this.overview.value()?.storefront;
    return p?.status === 'ACTIVE' && base?.url && base.status === 'PUBLISHED'
      ? `${base.url}/veiculos/${p.slug}`
      : null;
  });

  protected readonly form = this.fb.group({
    name: ['', [Validators.required, Validators.minLength(2)]],
    slug: ['', Validators.pattern(/^[a-z0-9]+(-[a-z0-9]+)*$/)],
    category: ['MOTORCYCLE' as ProductCategory, Validators.required],
    condition: ['NEW' as ProductCondition],
    brand: [''],
    model: [''],
    year: ['', Validators.pattern(/^\s*(19|20|21)\d{2}\s*$/)],
    price: ['', NUMBER],
    description: [''],
    featured: [false],
    spec: this.fb.group({
      rangeKm: ['', INTEGER],
      topSpeedKmh: ['', INTEGER],
      motorPowerW: ['', INTEGER],
      batteryKwh: ['', NUMBER],
      chargingTimeHours: ['', NUMBER],
      weightKg: ['', NUMBER],
      extra: this.fb.array<ReturnType<ProductEditPage['extraGroup']>>([]),
    }),
  });

  protected get extra(): FormArray {
    return this.form.controls.spec.controls.extra;
  }

  constructor() {
    // Preenche o formulário quando o produto carrega (não a cada foto).
    let loadedId: string | null = null;
    effect(() => {
      const p = this.product.value();
      if (!p || p.id === loadedId) return;
      loadedId = p.id;
      this.fill(p);
    });
  }

  private extraGroup(label = '', value = '') {
    return this.fb.group({
      label: [label, Validators.required],
      value: [value, Validators.required],
    });
  }

  protected addExtra(): void {
    this.extra.push(this.extraGroup());
  }

  private fill(p: ProductDetail): void {
    const text = (v: string | number | null | undefined) =>
      v === null || v === undefined ? '' : String(v);
    const s = p.specification;
    this.form.patchValue({
      name: p.name,
      slug: p.slug,
      category: p.category,
      condition: p.condition,
      brand: text(p.brand),
      model: text(p.model),
      year: text(p.year),
      price: text(p.price),
      description: text(p.description),
      featured: p.featured,
      spec: {
        rangeKm: text(s?.rangeKm),
        topSpeedKmh: text(s?.topSpeedKmh),
        motorPowerW: text(s?.motorPowerW),
        batteryKwh: text(s?.batteryKwh),
        chargingTimeHours: text(s?.chargingTimeHours),
        weightKg: text(s?.weightKg),
      },
    });
    this.extra.clear();
    for (const item of s?.extra ?? [])
      this.extra.push(this.extraGroup(item.label, item.value));
  }

  private toInput(): ProductInput {
    const v = this.form.getRawValue();
    const blank = (value: string) => value.trim() || null;
    return {
      name: v.name.trim(),
      ...(this.product.value() && v.slug ? { slug: v.slug } : {}),
      category: v.category,
      condition: v.condition,
      brand: blank(v.brand),
      model: blank(v.model),
      year: toNumber(v.year),
      price: toNumber(v.price),
      description: blank(v.description),
      featured: v.featured,
      specification: {
        rangeKm: toNumber(v.spec.rangeKm),
        topSpeedKmh: toNumber(v.spec.topSpeedKmh),
        motorPowerW: toNumber(v.spec.motorPowerW),
        batteryKwh: toNumber(v.spec.batteryKwh),
        chargingTimeHours: toNumber(v.spec.chargingTimeHours),
        weightKg: toNumber(v.spec.weightKg),
        extra: v.spec.extra.map((item) => ({
          label: item.label.trim(),
          value: item.value.trim(),
        })),
      },
    };
  }

  protected async save(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.notify.error(null, 'Revise os campos destacados.');
      return;
    }
    this.busy.set(true);
    try {
      const current = this.product.value();
      if (current) {
        this.product.set(
          await this.api.updateProduct(current.id, this.toInput()),
        );
        this.notify.success('Alterações salvas');
      } else {
        const created = await this.api.createProduct(this.toInput());
        this.notify.success('Rascunho salvo. Agora adicione as fotos.');
        await this.router.navigate(['/produtos', created.id], {
          replaceUrl: true,
        });
      }
    } catch (error) {
      this.notify.error(error);
    } finally {
      this.busy.set(false);
    }
  }

  protected async changeStatus(status: ProductStatus): Promise<void> {
    const p = this.product.value();
    if (!p) return;
    if (
      status === 'ARCHIVED' &&
      !confirm('Arquivar este veículo? Ele sai da vitrine.')
    )
      return;
    if (
      status === 'ACTIVE' &&
      p.images.length === 0 &&
      !confirm('Este veículo ainda não tem fotos. Publicar mesmo assim?')
    )
      return;
    this.busy.set(true);
    try {
      this.product.set(await this.api.updateProductStatus(p.id, status));
      this.notify.success(`Status: ${this.labels[status].label}`);
    } catch (error) {
      this.notify.error(error);
    } finally {
      this.busy.set(false);
    }
  }

  protected readonly message = (error: unknown) => errorMessage(error);
}

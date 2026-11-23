import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import {
  NonNullableFormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { AdminApi, Theme } from '../core/admin-api';
import { Notify } from '@manager-showcase/admin/ui';

type AssetKind = 'logo' | 'banner' | 'favicon';

const ASSETS: { kind: AssetKind; label: string; accept: string }[] = [
  {
    kind: 'logo',
    label: 'Logotipo',
    accept: 'image/png,image/jpeg,image/webp,image/svg+xml',
  },
  {
    kind: 'banner',
    label: 'Banner',
    accept: 'image/png,image/jpeg,image/webp',
  },
  {
    kind: 'favicon',
    label: 'Favicon',
    accept: 'image/png,image/x-icon,image/svg+xml',
  },
];
const MAX_BYTES = 5 * 1024 * 1024;
const HEX = /^#[0-9A-Fa-f]{6}$/;

/** Identidade visual: nome exibido, cores e imagens (upload direto ao storage). */
@Component({
  selector: 'ma-theme-form',
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .color {
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .color input[type='color'] {
      width: 44px;
      height: 44px;
      padding: 0;
      border: 1px solid var(--mat-sys-outline);
      border-radius: 8px;
      background: none;
      cursor: pointer;
    }
    .color mat-form-field {
      flex: 1;
    }
    .assets {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
      gap: 12px;
      margin: 8px 0 20px;
    }
    .asset {
      display: grid;
      gap: 8px;
      padding: 12px;
      border: 1px dashed var(--mat-sys-outline);
      border-radius: var(--sa-radius);
    }
    .preview {
      display: grid;
      place-items: center;
      height: 80px;
      border-radius: 8px;
      background: var(--mat-sys-surface-container);
      overflow: hidden;
    }
    .preview img {
      max-width: 100%;
      max-height: 100%;
      object-fit: contain;
    }
    .asset-actions {
      display: flex;
      flex-wrap: wrap;
      gap: 4px;
    }
    .sample {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 12px 16px;
      border-radius: var(--sa-radius);
      margin-bottom: 16px;
    }
  `,
  template: `
    <form [formGroup]="form" (ngSubmit)="save()">
      <div
        class="sample"
        [style.background]="form.value.secondaryColor"
        [style.color]="'#fff'"
      >
        <strong>{{ form.value.displayName || 'Nome da loja' }}</strong>
        <span
          class="status"
          [style.background]="form.value.primaryColor"
          [style.color]="'#fff'"
          >Ver ofertas</span
        >
      </div>

      <div class="form-grid">
        <mat-form-field>
          <mat-label>Nome exibido na vitrine</mat-label>
          <input matInput formControlName="displayName" />
        </mat-form-field>
        <div class="color">
          <input
            type="color"
            aria-label="Escolher cor primária"
            [value]="form.value.primaryColor"
            (input)="pick('primaryColor', $event)"
          />
          <mat-form-field>
            <mat-label>Cor primária</mat-label>
            <input matInput formControlName="primaryColor" />
            @if (form.controls.primaryColor.invalid) {
              <mat-error>Use #RRGGBB</mat-error>
            }
          </mat-form-field>
        </div>
        <div class="color">
          <input
            type="color"
            aria-label="Escolher cor secundária"
            [value]="form.value.secondaryColor"
            (input)="pick('secondaryColor', $event)"
          />
          <mat-form-field>
            <mat-label>Cor secundária</mat-label>
            <input matInput formControlName="secondaryColor" />
            @if (form.controls.secondaryColor.invalid) {
              <mat-error>Use #RRGGBB</mat-error>
            }
          </mat-form-field>
        </div>
      </div>

      <div class="assets">
        @for (asset of assets; track asset.kind) {
          <div class="asset">
            <strong>{{ asset.label }}</strong>
            <div class="preview">
              @if (urls()[asset.kind]; as url) {
                <img [src]="url" [alt]="asset.label" />
              } @else {
                <span class="muted">Sem imagem</span>
              }
            </div>
            <div class="asset-actions">
              <input
                #file
                type="file"
                hidden
                [accept]="asset.accept"
                (change)="upload(asset.kind, file)"
              />
              <button
                mat-stroked-button
                type="button"
                [disabled]="uploading() === asset.kind"
                (click)="file.click()"
              >
                {{ uploading() === asset.kind ? 'Enviando…' : 'Enviar' }}
              </button>
              @if (keys()[asset.kind]) {
                <button mat-button type="button" (click)="remove(asset.kind)">
                  Remover
                </button>
              }
            </div>
          </div>
        }
      </div>

      <div class="actions">
        <button mat-flat-button type="submit" [disabled]="saving()">
          {{ saving() ? 'Salvando…' : submitLabel() }}
        </button>
      </div>
    </form>
  `,
})
export class ThemeForm implements OnInit {
  private readonly api = inject(AdminApi);
  private readonly notify = inject(Notify);

  readonly tenantId = input.required<string>();
  readonly theme = input<Theme | null>(null);
  readonly submitLabel = input('Salvar');
  readonly saved = output<Theme>();

  protected readonly assets = ASSETS;
  protected readonly saving = signal(false);
  protected readonly uploading = signal<AssetKind | null>(null);
  protected readonly keys = signal<Record<AssetKind, string | null>>({
    logo: null,
    banner: null,
    favicon: null,
  });
  protected readonly urls = signal<Record<AssetKind, string | null>>({
    logo: null,
    banner: null,
    favicon: null,
  });

  protected readonly form = inject(NonNullableFormBuilder).group({
    displayName: ['', [Validators.required, Validators.minLength(2)]],
    primaryColor: ['#1F6FEB', [Validators.required, Validators.pattern(HEX)]],
    secondaryColor: ['#0D1117', [Validators.required, Validators.pattern(HEX)]],
  });

  ngOnInit(): void {
    const theme = this.theme();
    if (!theme) return;
    this.form.patchValue(theme);
    this.keys.set({
      logo: theme.logoKey,
      banner: theme.bannerKey,
      favicon: theme.faviconKey,
    });
    this.urls.set({
      logo: theme.logoUrl,
      banner: theme.bannerUrl,
      favicon: theme.faviconUrl,
    });
  }

  protected pick(
    control: 'primaryColor' | 'secondaryColor',
    event: Event,
  ): void {
    this.form.controls[control].setValue(
      (event.target as HTMLInputElement).value.toUpperCase(),
    );
  }

  protected async upload(
    kind: AssetKind,
    input: HTMLInputElement,
  ): Promise<void> {
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (file.size > MAX_BYTES) {
      this.notify.error(null, 'A imagem deve ter no máximo 5 MB.');
      return;
    }
    this.uploading.set(kind);
    try {
      const presigned = await this.api.presignThemeUpload(
        this.tenantId(),
        kind,
        file.type,
      );
      await this.api.uploadFile(presigned, file);
      this.keys.update((k) => ({ ...k, [kind]: presigned.key }));
      this.urls.update((u) => ({ ...u, [kind]: presigned.publicUrl }));
      this.notify.success('Imagem enviada. Salve para aplicar.');
    } catch (error) {
      this.notify.error(error, 'Não foi possível enviar a imagem.');
    } finally {
      this.uploading.set(null);
    }
  }

  protected remove(kind: AssetKind): void {
    this.keys.update((k) => ({ ...k, [kind]: null }));
    this.urls.update((u) => ({ ...u, [kind]: null }));
  }

  protected async save(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    try {
      const keys = this.keys();
      const theme = await this.api.updateTheme(this.tenantId(), {
        ...this.form.getRawValue(),
        logoKey: keys.logo,
        bannerKey: keys.banner,
        faviconKey: keys.favicon,
      });
      this.notify.success('Identidade visual salva');
      this.saved.emit(theme);
    } catch (error) {
      this.notify.error(error);
    } finally {
      this.saving.set(false);
    }
  }
}

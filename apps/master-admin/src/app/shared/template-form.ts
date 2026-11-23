import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  inject,
  input,
  linkedSignal,
  output,
  resource,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { AdminApi, Template } from '../core/admin-api';
import { Notify } from '@manager-showcase/admin/ui';

/** Escolha do template (versão ativa mais recente) e SEO da vitrine. */
@Component({
  selector: 'ma-template-form',
  imports: [FormsModule, MatButtonModule, MatFormFieldModule, MatInputModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .options {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
      gap: 12px;
      margin-bottom: 20px;
    }
    label.option {
      display: grid;
      gap: 4px;
      padding: 16px;
      border: 2px solid var(--mat-sys-outline-variant);
      border-radius: var(--sa-radius);
      cursor: pointer;
    }
    label.option.selected {
      border-color: var(--mat-sys-primary);
      background: var(--mat-sys-primary-container);
    }
    label.option input {
      position: absolute;
      opacity: 0;
      pointer-events: none;
    }
    label.option:has(input:focus-visible) {
      outline: 2px solid var(--mat-sys-primary);
      outline-offset: 2px;
    }
    strong {
      font: var(--mat-sys-title-small);
    }
    .meta {
      color: var(--mat-sys-on-surface-variant);
      font: var(--mat-sys-body-small);
    }
  `,
  template: `
    @if (templates.value(); as list) {
      <div class="options" role="radiogroup" aria-label="Template">
        @for (t of list; track t.id) {
          @let version = latest(t);
          @if (version) {
            <label class="option" [class.selected]="selected() === version.id">
              <input
                type="radio"
                name="template"
                [attr.aria-label]="t.name"
                [value]="version.id"
                [checked]="selected() === version.id"
                (change)="selected.set(version.id)"
              />
              <strong>{{ t.name }}</strong>
              <span>{{ t.description }}</span>
              <span class="meta">Versão {{ version.version }}</span>
            </label>
          }
        }
      </div>
    } @else {
      <p class="muted">Carregando templates…</p>
    }

    <div class="form-grid">
      <mat-form-field>
        <mat-label>Título para buscadores (SEO)</mat-label>
        <input matInput maxlength="70" [(ngModel)]="seoTitle" />
      </mat-form-field>
      <mat-form-field>
        <mat-label>Descrição para buscadores</mat-label>
        <input matInput maxlength="160" [(ngModel)]="seoDescription" />
      </mat-form-field>
    </div>

    <div class="actions">
      <button
        mat-flat-button
        type="button"
        [disabled]="!selected() || saving()"
        (click)="save()"
      >
        {{ saving() ? 'Salvando…' : submitLabel() }}
      </button>
    </div>
  `,
})
export class TemplateForm implements OnInit {
  private readonly api = inject(AdminApi);
  private readonly notify = inject(Notify);

  readonly tenantId = input.required<string>();
  readonly currentVersionId = input<string | null>(null);
  readonly initialSeoTitle = input<string | null>(null);
  readonly initialSeoDescription = input<string | null>(null);
  readonly submitLabel = input('Salvar');
  readonly saved = output<void>();

  protected readonly templates = resource({
    loader: () => this.api.templates(),
  });
  protected readonly selected = linkedSignal(() => this.currentVersionId());
  protected seoTitle = '';
  protected seoDescription = '';
  protected readonly saving = signal(false);

  ngOnInit(): void {
    this.seoTitle = this.initialSeoTitle() ?? '';
    this.seoDescription = this.initialSeoDescription() ?? '';
  }

  protected latest(template: Template) {
    return (
      template.versions.find((v) => v.status === 'ACTIVE') ??
      (template.versions.find((v) => v.id === this.currentVersionId()) || null)
    );
  }

  protected async save(): Promise<void> {
    const templateVersionId = this.selected();
    if (!templateVersionId) return;
    this.saving.set(true);
    try {
      await this.api.updateStorefront(this.tenantId(), {
        templateVersionId,
        seoTitle: this.seoTitle || undefined,
        seoDescription: this.seoDescription || undefined,
      });
      this.notify.success('Template salvo');
      this.saved.emit();
    } catch (error) {
      this.notify.error(error);
    } finally {
      this.saving.set(false);
    }
  }
}

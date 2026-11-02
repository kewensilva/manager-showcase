import {
  ChangeDetectionStrategy,
  Component,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import {
  NonNullableFormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatStepper, MatStepperModule } from '@angular/material/stepper';
import { Router, RouterLink } from '@angular/router';
import type { MembershipRole } from '@manager-showcase/shared/contracts';
import { AdminApi, Theme } from '../../core/admin-api';
import {
  InviteForm,
  Notify,
  SettingsForm,
  StoreSettings,
} from '@manager-showcase/admin/ui';
import { TemplateForm } from '../../shared/template-form';
import { ThemeForm } from '../../shared/theme-form';

/**
 * Cadastro guiado (fluxo da seção 13): dados → informações comerciais →
 * template → identidade visual → convite do proprietário. A loja é criada no
 * primeiro passo e cada passo salva por conta própria.
 */
@Component({
  selector: 'ma-tenant-create-page',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatStepperModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    TemplateForm,
    ThemeForm,
    SettingsForm,
    InviteForm,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    mat-stepper {
      background: transparent;
    }
    .step {
      padding-top: 8px;
    }
    .domain {
      margin: 0 0 16px;
    }
    .skip {
      margin-top: 12px;
    }
  `,
  template: `
    <section class="page">
      <header class="page-header">
        <h1>Nova loja</h1>
        <a mat-button routerLink="/lojas">Cancelar</a>
      </header>

      <div class="panel">
        <mat-stepper linear orientation="vertical" #stepper>
          <mat-step
            label="Dados da loja"
            [completed]="!!tenantId()"
            [editable]="!tenantId()"
          >
            <form class="step" [formGroup]="form" (ngSubmit)="create()">
              <div class="form-grid">
                <mat-form-field>
                  <mat-label>Nome da loja</mat-label>
                  <input
                    matInput
                    formControlName="name"
                    (input)="suggestSlug()"
                  />
                </mat-form-field>
                <mat-form-field>
                  <mat-label>Slug (subdomínio)</mat-label>
                  <input
                    matInput
                    formControlName="slug"
                    (input)="slugTouched = true"
                  />
                  <mat-hint>Não pode ser alterado depois</mat-hint>
                  @if (form.controls.slug.invalid) {
                    <mat-error
                      >Letras minúsculas, números e hífens (mín. 3)</mat-error
                    >
                  }
                </mat-form-field>
                <mat-form-field>
                  <mat-label>Razão social</mat-label>
                  <input matInput formControlName="legalName" />
                </mat-form-field>
                <mat-form-field>
                  <mat-label>CNPJ ou CPF</mat-label>
                  <input
                    matInput
                    formControlName="document"
                    inputmode="numeric"
                  />
                </mat-form-field>
              </div>
              <div class="actions">
                <button mat-flat-button type="submit" [disabled]="creating()">
                  {{ creating() ? 'Criando…' : 'Criar loja e continuar' }}
                </button>
              </div>
            </form>
          </mat-step>

          <mat-step
            label="Informações comerciais"
            [completed]="done().settings"
          >
            @if (tenantId(); as id) {
              <div class="step">
                <p class="domain muted">
                  Endereço da vitrine: <strong>{{ hostname() }}</strong>
                </p>
                <ui-settings-form
                  [save]="saveSettings"
                  submitLabel="Salvar e continuar"
                  (saved)="next('settings')"
                />
              </div>
            }
          </mat-step>

          <mat-step label="Template" [completed]="done().template">
            @if (tenantId(); as id) {
              <div class="step">
                <ma-template-form
                  [tenantId]="id"
                  submitLabel="Salvar e continuar"
                  (saved)="next('template')"
                />
              </div>
            }
          </mat-step>

          <mat-step label="Identidade visual" [completed]="done().theme">
            @if (tenantId(); as id) {
              <div class="step">
                <ma-theme-form
                  [tenantId]="id"
                  [theme]="initialTheme()"
                  submitLabel="Salvar e continuar"
                  (saved)="next('theme')"
                />
              </div>
            }
          </mat-step>

          <mat-step label="Convidar proprietário">
            @if (tenantId(); as id) {
              <div class="step">
                <p class="muted">
                  O proprietário recebe um e-mail para definir a senha e acessar
                  o painel da loja.
                </p>
                <ui-invite-form [send]="sendInvite" (invited)="finish()" />
                <div class="actions skip">
                  <button mat-button type="button" (click)="finish()">
                    Pular e ir para a loja
                  </button>
                </div>
              </div>
            }
          </mat-step>
        </mat-stepper>
      </div>
    </section>
  `,
})
export class TenantCreatePage {
  private readonly api = inject(AdminApi);
  private readonly notify = inject(Notify);
  private readonly router = inject(Router);
  private readonly stepper = viewChild.required<MatStepper>('stepper');

  protected slugTouched = false;
  protected readonly creating = signal(false);
  protected readonly tenantId = signal<string | null>(null);
  protected readonly hostname = signal('');
  protected readonly initialTheme = signal<Theme | null>(null);
  protected readonly done = signal({
    settings: false,
    template: false,
    theme: false,
  });

  protected readonly form = inject(NonNullableFormBuilder).group({
    name: ['', [Validators.required, Validators.minLength(2)]],
    slug: [
      '',
      [Validators.minLength(3), Validators.pattern(/^[a-z0-9]+(-[a-z0-9]+)*$/)],
    ],
    legalName: [''],
    document: [''],
  });

  protected readonly saveSettings = (body: Partial<StoreSettings>) =>
    this.api.updateSettings(this.requireTenant(), body);
  protected readonly sendInvite = (email: string, role: MembershipRole) =>
    this.api.inviteMember(this.requireTenant(), email, role);

  private requireTenant(): string {
    const id = this.tenantId();
    if (!id) throw new Error('Loja ainda não criada');
    return id;
  }

  protected suggestSlug(): void {
    if (this.slugTouched) return;
    const slug = this.form.controls.name.value
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 63);
    this.form.controls.slug.setValue(slug);
  }

  protected async create(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.creating.set(true);
    try {
      const { name, slug, legalName, document } = this.form.getRawValue();
      const tenant = await this.api.createTenant({
        name,
        slug: slug || undefined,
        legalName: legalName || undefined,
        document: document || undefined,
      });
      const detail = await this.api.tenant(tenant.id);
      this.hostname.set(
        detail.domains.find((d) => d.isPrimary)?.hostname ?? '',
      );
      this.initialTheme.set(detail.theme);
      this.tenantId.set(tenant.id);
      this.notify.success('Loja criada');
      setTimeout(() => this.stepper().next());
    } catch (error) {
      this.notify.error(error);
    } finally {
      this.creating.set(false);
    }
  }

  protected next(step: 'settings' | 'template' | 'theme'): void {
    this.done.update((d) => ({ ...d, [step]: true }));
    setTimeout(() => this.stepper().next());
  }

  protected finish(): void {
    void this.router.navigate(['/lojas', this.tenantId()]);
  }
}

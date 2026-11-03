import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import {
  AbstractControl,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { Router } from '@angular/router';
import { AuthStore } from '../auth.store';
import { errorMessage } from '../http-error';
import { InvitePreview } from '../session';
import { PasswordToggle } from './password-toggle';

const ROLE_LABELS: Record<string, string> = {
  STORE_ADMIN: 'Administrador(a)',
  STORE_OPERATOR: 'Operador(a)',
};

function passwordsMatch(group: AbstractControl): ValidationErrors | null {
  const { password, confirm } = group.value as {
    password: string;
    confirm: string;
  };
  return password === confirm ? null : { mismatch: true };
}

/**
 * Aceite de convite. O token chega no fragmento da URL (`/convite#token=…`),
 * que não é enviado a servidores, e é removido da barra de endereço logo após
 * a leitura.
 */
@Component({
  selector: 'auth-invite-accept-page',
  imports: [
    ReactiveFormsModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
    PasswordToggle,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './auth-page.scss',
  template: `
    <main class="card">
      <h1>Aceitar convite</h1>
      @if (loadingInvite()) {
        <p class="subtitle">Verificando convite…</p>
      } @else if (invite(); as invite) {
        <p class="subtitle">
          @if (invite.platformAdmin) {
            Você foi convidado(a) para administrar a plataforma.
          } @else {
            Você foi convidado(a) para a loja
            <strong>{{ invite.tenantName }}</strong> como
            {{ roleLabel(invite.role) }}.
          }
        </p>
        @if (error()) {
          <p class="error" role="alert">{{ error() }}</p>
        }
        <form [formGroup]="form" (ngSubmit)="submit(invite)">
          <mat-form-field appearance="outline">
            <mat-label>E-mail</mat-label>
            <input matInput [value]="invite.email" disabled />
          </mat-form-field>
          @if (invite.existingAccount) {
            <p class="info">Você já tem conta. Confirme com sua senha atual.</p>
          } @else {
            <mat-form-field appearance="outline">
              <mat-label>Seu nome</mat-label>
              <input matInput formControlName="name" autocomplete="name" />
            </mat-form-field>
          }
          <mat-form-field appearance="outline">
            <mat-label>{{
              invite.existingAccount ? 'Senha atual' : 'Crie uma senha'
            }}</mat-label>
            <input
              #password
              matInput
              type="password"
              formControlName="password"
              [attr.autocomplete]="
                invite.existingAccount ? 'current-password' : 'new-password'
              "
            />
            <button
              mat-icon-button
              matSuffix
              [authPasswordToggle]="password"
              #passwordEye="authPasswordToggle"
            >
              <mat-icon fontSet="material-symbols-outlined">{{
                passwordEye.visible() ? 'visibility_off' : 'visibility'
              }}</mat-icon>
            </button>
            @if (!invite.existingAccount) {
              <mat-hint>Mínimo de 10 caracteres</mat-hint>
            }
          </mat-form-field>
          @if (!invite.existingAccount) {
            <mat-form-field appearance="outline">
              <mat-label>Confirme a senha</mat-label>
              <input
                #confirm
                matInput
                type="password"
                formControlName="confirm"
                autocomplete="new-password"
              />
              <button
                mat-icon-button
                matSuffix
                [authPasswordToggle]="confirm"
                #confirmEye="authPasswordToggle"
              >
                <mat-icon fontSet="material-symbols-outlined">{{
                  confirmEye.visible() ? 'visibility_off' : 'visibility'
                }}</mat-icon>
              </button>
              @if (form.hasError('mismatch') && form.controls.confirm.touched) {
                <mat-error>As senhas não conferem</mat-error>
              }
            </mat-form-field>
          }
          <button mat-flat-button type="submit" [disabled]="submitting()">
            {{ submitting() ? 'Enviando…' : 'Aceitar convite' }}
          </button>
        </form>
      } @else {
        <p class="error" role="alert">{{ error() }}</p>
      }
    </main>
  `,
})
export class InviteAcceptPage implements OnInit {
  private readonly auth = inject(AuthStore);
  private readonly router = inject(Router);
  private token: string | null = null;

  protected readonly loadingInvite = signal(true);
  protected readonly submitting = signal(false);
  protected readonly invite = signal<InvitePreview | null>(null);
  protected readonly error = signal<string | null>(null);

  protected readonly form = inject(NonNullableFormBuilder).group(
    {
      name: ['', [Validators.required, Validators.minLength(2)]],
      password: ['', [Validators.required, Validators.minLength(10)]],
      confirm: [''],
    },
    { validators: passwordsMatch },
  );

  async ngOnInit(): Promise<void> {
    this.token =
      new URLSearchParams(window.location.hash.slice(1)).get('token') ?? null;
    history.replaceState(null, '', window.location.pathname);

    if (!this.token) {
      this.error.set('Link de convite inválido.');
      this.loadingInvite.set(false);
      return;
    }
    try {
      const invite = await this.auth.previewInvite(this.token);
      if (invite.existingAccount) {
        this.form.controls.name.disable();
        this.form.controls.password.setValidators(Validators.required);
        this.form.controls.password.updateValueAndValidity();
        this.form.controls.confirm.disable();
        this.form.setValidators(null);
        this.form.updateValueAndValidity();
      }
      this.invite.set(invite);
    } catch (error) {
      this.error.set(errorMessage(error, 'Convite inválido ou expirado.'));
    } finally {
      this.loadingInvite.set(false);
    }
  }

  protected roleLabel(role: string | null): string {
    return ROLE_LABELS[role ?? ''] ?? 'membro';
  }

  protected async submit(invite: InvitePreview): Promise<void> {
    if (this.form.invalid || !this.token) {
      this.form.markAllAsTouched();
      return;
    }
    this.submitting.set(true);
    this.error.set(null);
    try {
      const { name, password } = this.form.getRawValue();
      await this.auth.acceptInvite(this.token, name || invite.email, password);
      await this.router.navigate(['/login'], {
        queryParams: { email: invite.email, invite: 'accepted' },
      });
    } catch (error) {
      this.error.set(errorMessage(error));
    } finally {
      this.submitting.set(false);
    }
  }
}

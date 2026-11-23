import {
  ChangeDetectionStrategy,
  Component,
  inject,
  signal,
} from '@angular/core';
import {
  NonNullableFormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthStore } from '../auth.store';
import { errorMessage } from '../http-error';
import { PanelAudience, sessionFitsAudience } from '../session';
import { PasswordToggle } from './password-toggle';

/** Dados de rota esperados pela tela de login. */
export interface LoginPageData {
  title: string;
  subtitle: string;
  audience: PanelAudience;
  /** Pontos de destaque no lado da marca (telas largas). */
  highlights?: string[];
}

@Component({
  selector: 'auth-login-page',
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
  host: { class: 'split' },
  template: `
    <aside class="brand" aria-hidden="true">
      <div class="logo">
        <span class="mark"
          ><img src="brand/mark.png" alt="" width="44" height="26"
        /></span>
        <span><span class="gestor">GESTOR</span>MOOV</span>
      </div>
      <div>
        <p class="headline">
          Vitrine, vendas e pós-venda da loja de veículos elétricos
        </p>
        <p class="lead">Tudo num painel só, do primeiro contato à revisão.</p>
        @if (data.highlights?.length) {
          <ul>
            @for (item of data.highlights; track item) {
              <li>
                <mat-icon fontSet="material-symbols-outlined">check</mat-icon>
                {{ item }}
              </li>
            }
          </ul>
        }
      </div>
      <small>GESTORMOOV · gestão para lojas de mobilidade elétrica</small>
    </aside>

    <main class="card">
      <h1>{{ data.title }}</h1>
      <p class="subtitle">{{ data.subtitle }}</p>

      @if (notice()) {
        <p class="info" role="status">{{ notice() }}</p>
      }
      @if (error()) {
        <p class="error" role="alert">{{ error() }}</p>
      }

      <form [formGroup]="form" (ngSubmit)="submit()">
        <mat-form-field appearance="outline">
          <mat-label>E-mail</mat-label>
          <input
            matInput
            type="email"
            formControlName="email"
            autocomplete="username"
          />
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Senha</mat-label>
          <input
            #password
            matInput
            type="password"
            formControlName="password"
            autocomplete="current-password"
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
        </mat-form-field>
        <button mat-flat-button type="submit" [disabled]="loading()">
          {{ loading() ? 'Entrando…' : 'Entrar' }}
        </button>
      </form>
    </main>
  `,
})
export class LoginPage {
  private readonly auth = inject(AuthStore);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly data = this.route.snapshot.data as LoginPageData;
  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(
    this.route.snapshot.queryParamMap.get('error') === 'forbidden'
      ? 'Sua conta não tem acesso a este painel.'
      : null,
  );
  protected readonly notice = signal<string | null>(
    this.route.snapshot.queryParamMap.get('invite') === 'accepted'
      ? 'Convite aceito. Entre com seu e-mail e senha.'
      : null,
  );

  protected readonly form = inject(NonNullableFormBuilder).group({
    email: [
      this.route.snapshot.queryParamMap.get('email') ?? '',
      [Validators.required, Validators.email],
    ],
    password: ['', Validators.required],
  });

  protected async submit(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.loading.set(true);
    this.error.set(null);
    try {
      const { email, password } = this.form.getRawValue();
      const session = await this.auth.login(email, password);
      if (!sessionFitsAudience(session, this.data.audience)) {
        await this.auth.logout();
        this.error.set('Sua conta não tem acesso a este painel.');
        return;
      }
      const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
      await this.router.navigateByUrl(
        returnUrl?.startsWith('/') && !returnUrl.startsWith('//')
          ? returnUrl
          : '/',
      );
    } catch (error) {
      this.error.set(errorMessage(error, 'Não foi possível entrar.'));
    } finally {
      this.loading.set(false);
    }
  }
}

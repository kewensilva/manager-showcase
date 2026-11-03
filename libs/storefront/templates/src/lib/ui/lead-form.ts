import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  inject,
  input,
  signal,
} from '@angular/core';
import {
  AbstractControl,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { StorefrontApi } from '../data/storefront-api';

function contactRequired(group: AbstractControl): ValidationErrors | null {
  const { email, phone } = group.value as { email: string; phone: string };
  return email.trim() || phone.trim() ? null : { contact: true };
}

/**
 * Formulário de contato. Registra um lead na loja da vitrine com aceite da
 * política de privacidade. O campo "website" fica escondido de pessoas e
 * descarta envios automáticos.
 */
@Component({
  selector: 'sf-lead-form',
  imports: [ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    form {
      display: grid;
      gap: 12px;
    }
    label {
      display: grid;
      gap: 4px;
      font-size: 14px;
      font-weight: 600;
    }
    input,
    textarea {
      box-sizing: border-box;
      width: 100%;
      min-width: 0;
      font: inherit;
      padding: 10px 12px;
      border: 1px solid var(--field-border, #cbd5e1);
      border-radius: 8px;
      background: var(--field-bg, #fff);
      color: inherit;
    }
    input:focus-visible,
    textarea:focus-visible {
      outline: 2px solid var(--store-primary);
      outline-offset: 1px;
    }
    .row {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(180px, 100%), 1fr));
      gap: 12px;
    }
    .consent {
      display: flex;
      gap: 8px;
      align-items: flex-start;
      font-weight: 400;
    }
    .consent input {
      width: auto;
      margin-top: 3px;
    }
    .trap {
      position: absolute;
      left: -10000px;
      width: 1px;
      height: 1px;
      overflow: hidden;
    }
    button {
      min-height: 48px;
      border: 0;
      border-radius: var(--button-radius, 999px);
      background: var(--store-primary);
      color: var(--store-on-primary, #fff);
      font: inherit;
      font-weight: 700;
      cursor: pointer;
    }
    button:disabled {
      opacity: 0.6;
      cursor: progress;
    }
    .error {
      margin: 0;
      color: #b42318;
      font-size: 14px;
    }
    .success {
      padding: 16px;
      border-radius: 12px;
      background: color-mix(in srgb, var(--store-primary) 12%, transparent);
    }
  `,
  template: `
    @if (sent()) {
      <p class="success" role="status">
        Recebemos sua mensagem! A loja vai entrar em contato em breve.
      </p>
    } @else {
      <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
        <label>
          Nome
          <input formControlName="name" autocomplete="name" required />
        </label>
        <div class="row">
          <label>
            Telefone / WhatsApp
            <input
              formControlName="phone"
              type="tel"
              autocomplete="tel"
              inputmode="tel"
            />
          </label>
          <label>
            E-mail
            <input formControlName="email" type="email" autocomplete="email" />
          </label>
        </div>
        <label>
          Mensagem
          <textarea formControlName="message" rows="3"></textarea>
        </label>
        <div class="trap" aria-hidden="true">
          <label
            >Site
            <input formControlName="website" tabindex="-1" autocomplete="off"
          /></label>
        </div>
        <label class="consent">
          <input type="checkbox" formControlName="consent" />
          <span
            >Autorizo a loja a usar meus dados para responder este contato,
            conforme a LGPD.</span
          >
        </label>
        @if (error()) {
          <p class="error" role="alert">{{ error() }}</p>
        }
        <button type="submit" [disabled]="sending()">
          {{ sending() ? 'Enviando…' : submitLabel() }}
        </button>
      </form>
    }
  `,
})
export class LeadForm {
  private readonly api = inject(StorefrontApi);

  readonly productSlug = input<string | undefined>(undefined);
  readonly submitLabel = input('Enviar mensagem');
  readonly initialMessage = input('');

  protected readonly sending = signal(false);
  protected readonly sent = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly form = inject(NonNullableFormBuilder).group(
    {
      name: ['', [Validators.required, Validators.minLength(2)]],
      phone: [''],
      email: ['', Validators.email],
      message: [''],
      consent: [false, Validators.requiredTrue],
      website: [''],
    },
    { validators: contactRequired },
  );

  protected async submit(): Promise<void> {
    this.error.set(null);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      const v = this.form.controls;
      this.error.set(
        v.name.invalid
          ? 'Informe seu nome.'
          : this.form.hasError('contact')
            ? 'Informe um telefone ou e-mail para retorno.'
            : v.email.invalid
              ? 'E-mail inválido.'
              : 'É preciso autorizar o uso dos dados para enviar.',
      );
      return;
    }
    this.sending.set(true);
    try {
      const { name, phone, email, message, website } = this.form.getRawValue();
      await this.api.createLead({
        name: name.trim(),
        phone: phone.trim() || undefined,
        email: email.trim() || undefined,
        message: (message || this.initialMessage()).trim() || undefined,
        productSlug: this.productSlug(),
        consent: true,
        website: website || undefined,
      });
      this.sent.set(true);
    } catch (error) {
      const message =
        error instanceof HttpErrorResponse && error.status === 429
          ? 'Muitas tentativas. Aguarde um minuto e tente de novo.'
          : 'Não foi possível enviar agora. Tente novamente.';
      this.error.set(message);
    } finally {
      this.sending.set(false);
    }
  }
}

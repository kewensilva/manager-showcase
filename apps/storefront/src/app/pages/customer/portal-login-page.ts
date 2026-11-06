import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import {
  StoreContext,
  StorefrontApi,
  whatsappUrl,
} from '@manager-showcase/storefront/templates';
import { Seo } from '../../seo';

/** Entrada do portal: CPF e, depois, o código enviado ao e-mail. */
@Component({
  selector: 'sf-portal-login-page',
  imports: [FormsModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrls: ['../page.scss', './portal.scss'],
  template: `
    <div class="page narrow">
      <h1>Minha moto</h1>
      <p class="lead">
        Garantia, revisões e serviços da sua moto comprada na
        {{ storeName() }}.
      </p>

      <form class="card" (ngSubmit)="step() === 'cpf' ? send() : verify()">
        @if (step() === 'cpf') {
          <label>
            CPF
            <input
              name="document"
              [(ngModel)]="document"
              inputmode="numeric"
              autocomplete="off"
              placeholder="000.000.000-00"
            />
          </label>
          <p class="hint">
            Enviaremos um código para o e-mail cadastrado na loja.
          </p>
        } @else {
          <p>
            Se o CPF estiver cadastrado, você recebeu um código de 6 dígitos no
            e-mail. Ele vale por 10 minutos.
          </p>
          <label>
            Código
            <input
              name="code"
              [(ngModel)]="code"
              inputmode="numeric"
              autocomplete="one-time-code"
              maxlength="6"
            />
          </label>
        }
        @if (error()) {
          <p class="error" role="alert">{{ error() }}</p>
        }
        <button type="submit" class="primary" [disabled]="busy()">
          {{
            busy() ? 'Aguarde…' : step() === 'cpf' ? 'Receber código' : 'Entrar'
          }}
        </button>
        @if (step() === 'code') {
          <button
            type="button"
            class="link"
            (click)="step.set('cpf'); code = ''"
          >
            Trocar CPF ou reenviar código
          </button>
        }
      </form>

      @if (whatsapp(); as url) {
        <p class="hint">
          Não tem e-mail cadastrado ou não recebeu?
          <a [href]="url" target="_blank" rel="noopener"
            >Fale com a loja pelo WhatsApp</a
          >.
        </p>
      }
      <p class="hint"><a routerLink="/">← Voltar à loja</a></p>
    </div>
  `,
})
export class PortalLoginPage {
  private readonly api = inject(StorefrontApi);
  private readonly router = inject(Router);
  private readonly context = inject(StoreContext);

  protected document = '';
  protected code = '';
  protected readonly step = signal<'cpf' | 'code'>('cpf');
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly storeName = computed(() => this.context.store().name);
  protected readonly whatsapp = computed(() => {
    const number = this.context.store().whatsappNumber;
    return number
      ? whatsappUrl(
          number,
          'Olá! Quero acessar Minha moto, mas não recebi o código.',
        )
      : null;
  });

  constructor() {
    inject(Seo).set({
      title: 'Minha moto',
      path: '/minha-moto/entrar',
      noindex: true,
    });
  }

  private digits(value: string): string {
    return value.replace(/\D/g, '');
  }

  protected async send(): Promise<void> {
    this.error.set(null);
    if (this.digits(this.document).length !== 11) {
      this.error.set('Informe o CPF com 11 dígitos.');
      return;
    }
    await this.run(async () => {
      await this.api.requestPortalCode(this.digits(this.document));
      this.step.set('code');
    });
  }

  protected async verify(): Promise<void> {
    this.error.set(null);
    if (this.digits(this.code).length !== 6) {
      this.error.set('O código tem 6 dígitos.');
      return;
    }
    await this.run(async () => {
      await this.api.verifyPortalCode(
        this.digits(this.document),
        this.digits(this.code),
      );
      await this.router.navigateByUrl('/minha-moto');
    });
  }

  private async run(action: () => Promise<void>): Promise<void> {
    this.busy.set(true);
    try {
      await action();
    } catch (error) {
      this.error.set(
        error instanceof HttpErrorResponse && error.status === 429
          ? 'Muitas tentativas. Aguarde um minuto.'
          : error instanceof HttpErrorResponse && error.status === 400
            ? 'Código inválido ou expirado.'
            : 'Não foi possível continuar agora. Tente de novo.',
      );
    } finally {
      this.busy.set(false);
    }
  }
}

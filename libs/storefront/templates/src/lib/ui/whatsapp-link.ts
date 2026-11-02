import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
} from '@angular/core';
import { StoreContext } from '../data/store-context';
import { StorefrontApi } from '../data/storefront-api';
import { whatsappUrl } from '../data/format';

/**
 * Botão de WhatsApp. O clique é contado como evento da vitrine — nunca como
 * lead, que exige dados preenchidos pelo visitante.
 */
@Component({
  selector: 'sf-whatsapp-link',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    a {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      min-height: 48px;
      padding: 0 22px;
      border-radius: var(--button-radius, 999px);
      background: #25d366;
      color: #0b2e17;
      font-weight: 700;
      text-decoration: none;
    }
    a:hover {
      filter: brightness(0.95);
    }
    :host(.floating) a {
      position: fixed;
      right: 16px;
      bottom: 16px;
      z-index: 20;
      box-shadow: 0 6px 20px rgb(0 0 0 / 0.25);
    }
    svg {
      width: 20px;
      height: 20px;
      fill: currentColor;
    }
  `,
  template: `
    @if (href(); as url) {
      <a
        [href]="url"
        target="_blank"
        rel="noopener"
        [attr.aria-label]="label() + ' (abre o WhatsApp)'"
        (click)="track()"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path
            d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm5.2 14.1c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.3-.7-2.8-1.1-4.5-3.9-4.7-4.1-.1-.2-1.1-1.5-1.1-2.8s.7-2 1-2.3c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.8 2c.1.2.1.4 0 .5l-.4.6-.4.4c-.1.2-.3.3-.1.6.2.3.8 1.3 1.7 2.1 1.2 1 2.1 1.3 2.4 1.5.3.1.5.1.6-.1l.9-1.1c.2-.3.4-.2.6-.1l1.9.9c.3.1.5.2.5.3.1.2.1.7-.1 1.2Z"
          />
        </svg>
        <span>{{ label() }}</span>
      </a>
    }
  `,
})
export class WhatsappLink {
  private readonly context = inject(StoreContext);
  private readonly api = inject(StorefrontApi);

  readonly label = input('Falar no WhatsApp');
  readonly message = input<string | null>(null);
  readonly productSlug = input<string | undefined>(undefined);

  protected readonly href = computed(() => {
    const number = this.context.store().whatsappNumber;
    if (!number) return null;
    const text =
      this.message() ??
      `Olá! Vi a vitrine da ${this.context.store().name} e gostaria de mais informações.`;
    return whatsappUrl(number, text);
  });

  protected track(): void {
    this.api.trackWhatsappClick(this.productSlug());
  }
}

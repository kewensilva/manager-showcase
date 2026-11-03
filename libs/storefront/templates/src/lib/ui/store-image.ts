import {
  ChangeDetectionStrategy,
  Component,
  input,
  signal,
} from '@angular/core';

/**
 * Imagem com fundo de reserva: se o arquivo não carregar (ou não existir),
 * fica o gradiente nas cores da loja, sem ícone de imagem quebrada.
 */
@Component({
  selector: 'sf-image',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[style.aspect-ratio]': 'ratio()' },
  styles: `
    :host {
      display: block;
      overflow: hidden;
      background: linear-gradient(
        135deg,
        color-mix(in srgb, var(--store-primary) 35%, #fff),
        color-mix(in srgb, var(--store-secondary) 25%, #fff)
      );
    }
    img {
      display: block;
      width: 100%;
      height: 100%;
      object-fit: cover;
      object-position: var(--img-position, center);
      color: transparent;
    }
  `,
  template: `
    @if (src() && !failed()) {
      <img
        [src]="src()"
        [alt]="alt()"
        [attr.loading]="eager() ? 'eager' : 'lazy'"
        decoding="async"
        (error)="failed.set(true)"
      />
    }
  `,
})
export class StoreImage {
  readonly src = input<string | null | undefined>(null);
  readonly alt = input('');
  readonly ratio = input('4 / 3');
  readonly eager = input(false);
  protected readonly failed = signal(false);
}

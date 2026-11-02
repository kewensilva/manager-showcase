import {
  ChangeDetectionStrategy,
  Component,
  inject,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { StoreContext } from '../data/store-context';

/** Logotipo da loja (ou o nome, se não houver logo ou ela não carregar). */
@Component({
  selector: 'sf-store-brand',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    a {
      display: inline-flex;
      align-items: center;
      color: inherit;
      text-decoration: none;
      font-weight: 800;
      font-size: var(--brand-size, 20px);
      letter-spacing: var(--brand-spacing, 0);
      text-transform: var(--brand-transform, none);
    }
    img {
      display: block;
      max-height: 44px;
      max-width: 180px;
      object-fit: contain;
    }
  `,
  template: `
    <a
      routerLink="/"
      [attr.aria-label]="'Página inicial · ' + context.theme().displayName"
    >
      @if (context.theme().logoUrl && !failed()) {
        <img
          [src]="context.theme().logoUrl"
          [alt]="context.theme().displayName"
          (error)="failed.set(true)"
        />
      } @else {
        {{ context.theme().displayName }}
      }
    </a>
  `,
})
export class StoreBrand {
  protected readonly context = inject(StoreContext);
  protected readonly failed = signal(false);
}

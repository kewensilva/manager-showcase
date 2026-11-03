import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { COMPARE_MAX } from '@manager-showcase/shared/contracts';
import { filter, map } from 'rxjs';
import { CompareSelection } from '../data/compare-selection';
import { StoreImage } from './store-image';

/** Barra fixa com os veículos escolhidos e o atalho para o comparador. */
@Component({
  selector: 'sf-compare-bar',
  imports: [RouterLink, StoreImage],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    aside {
      position: fixed;
      inset: auto 12px 12px;
      z-index: 30;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      max-width: 760px;
      margin: 0 auto;
      padding: 10px 12px;
      border: 1px solid var(--card-border, #e5e7eb);
      border-radius: 16px;
      background: var(--bar-bg, #fff);
      color: var(--bar-fg, #111827);
      box-shadow: 0 12px 40px rgb(0 0 0 / 0.25);
    }
    ul {
      display: flex;
      gap: 8px;
      margin: 0;
      padding: 0;
      list-style: none;
    }
    li {
      position: relative;
      width: 56px;
    }
    sf-image {
      border-radius: 8px;
    }
    li button {
      position: absolute;
      top: -6px;
      right: -6px;
      width: 20px;
      height: 20px;
      border: 0;
      border-radius: 50%;
      background: #111827;
      color: #fff;
      font-size: 12px;
      line-height: 1;
      cursor: pointer;
    }
    .slot {
      display: grid;
      place-items: center;
      aspect-ratio: 4 / 3;
      border: 1px dashed currentColor;
      border-radius: 8px;
      opacity: 0.35;
      font-size: 18px;
    }
    .actions {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .clear {
      border: 0;
      background: none;
      color: inherit;
      font: inherit;
      font-size: 14px;
      text-decoration: underline;
      cursor: pointer;
    }
    a {
      display: inline-flex;
      align-items: center;
      min-height: 40px;
      padding: 0 18px;
      border-radius: var(--button-radius, 999px);
      background: var(--store-primary);
      color: var(--store-on-primary, #fff);
      font-weight: 700;
      text-decoration: none;
    }
    a[aria-disabled='true'] {
      opacity: 0.5;
      pointer-events: none;
    }
  `,
  template: `
    @if (selection.count() && !onComparePage()) {
      <aside aria-label="Veículos para comparar">
        <ul>
          @for (item of selection.items(); track item.slug) {
            <li>
              <sf-image [src]="item.coverUrl" [alt]="item.name" />
              <button
                type="button"
                [attr.aria-label]="'Tirar ' + item.name + ' da comparação'"
                (click)="selection.remove(item.slug)"
              >
                ×
              </button>
            </li>
          }
          @for (slot of slots(); track $index) {
            <li class="slot" aria-hidden="true">+</li>
          }
        </ul>
        <div class="actions">
          <button type="button" class="clear" (click)="selection.clear()">
            Limpar
          </button>
          <a
            [routerLink]="'/comparar'"
            [queryParams]="{ v: selection.slugs().join(',') }"
            [attr.aria-disabled]="selection.count() < 2"
            >{{
              selection.count() < 2
                ? 'Escolha mais 1 para comparar'
                : 'Comparar ' + selection.count()
            }}</a
          >
        </div>
      </aside>
    }
  `,
})
export class CompareBar {
  protected readonly selection = inject(CompareSelection);
  private readonly router = inject(Router);

  protected readonly onComparePage = toSignal(
    this.router.events.pipe(
      filter((event) => event instanceof NavigationEnd),
      map((event) => event.urlAfterRedirects.startsWith('/comparar')),
    ),
    { initialValue: this.router.url.startsWith('/comparar') },
  );

  protected slots(): unknown[] {
    return Array.from({ length: COMPARE_MAX - this.selection.count() });
  }
}

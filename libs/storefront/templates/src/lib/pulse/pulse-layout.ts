import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { CompareBar } from '../ui/compare-bar';
import { MainNav } from '../ui/main-nav';
import { StoreBrand } from '../ui/store-brand';
import { StoreFooter } from '../ui/store-footer';

/**
 * Pulso: quase preto, tipografia condensada em caixa alta e a cor da loja
 * como destaque elétrico. Cards cinza-grafite com cantos médios.
 */
@Component({
  selector: 'sf-pulse-layout',
  imports: [
    RouterOutlet,
    RouterLink,
    MainNav,
    StoreBrand,
    StoreFooter,
    CompareBar,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      min-height: 100dvh;
      background: var(--page-bg);
      color: #f2f2f2;
      font-family:
        system-ui,
        -apple-system,
        'Segoe UI',
        sans-serif;
      color-scheme: dark;
      --page-bg: #0b0b0c;
      --card-bg: #1a1a1c;
      --card-border: #2a2a2e;
      --card-radius: 14px;
      --card-min: 220px;
      --button-radius: 999px;
      --field-bg: #141416;
      --field-border: #36363b;
      --bar-bg: #1a1a1c;
      --bar-fg: #f2f2f2;
      --badge-free: var(--store-primary);
      --card-accent: #a1a1aa;
      --display:
        'Oswald', 'Bebas Neue', 'Roboto Condensed', 'Arial Narrow',
        'Helvetica Neue', sans-serif;
      --brand-size: 22px;
      --brand-transform: uppercase;
    }
    header {
      position: sticky;
      top: 0;
      z-index: 20;
      background: rgb(11 11 12 / 0.88);
      backdrop-filter: blur(12px);
    }
    .bar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px 28px;
      max-width: 1240px;
      margin: 0 auto;
      padding: 14px 16px;
    }
    .end {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .search {
      display: grid;
      place-items: center;
      width: 40px;
      height: 40px;
      border: 1px solid var(--card-border);
      border-radius: 50%;
      color: inherit;
      text-decoration: none;
    }
    .cta {
      display: inline-flex;
      align-items: center;
      min-height: 40px;
      padding: 0 18px;
      border-radius: 999px;
      background: var(--store-primary);
      color: var(--store-on-primary);
      font-weight: 800;
      text-decoration: none;
    }
    main {
      flex: 1;
    }
    @media (max-width: 640px) {
      /* No celular o cabeçalho quebra em linhas: rola junto com a página. */
      header {
        position: static;
      }
    }
    footer {
      margin-top: 72px;
      background: #070708;
      border-top: 1px solid #1c1c1f;
    }
  `,
  template: `
    <header>
      <div class="bar">
        <sf-store-brand />
        <sf-main-nav />
        <div class="end">
          <a class="search" routerLink="/veiculos" aria-label="Buscar veículos"
            >⌕</a
          >
          <a class="cta" routerLink="/contato">Fale conosco</a>
        </div>
      </div>
    </header>
    <main><router-outlet /></main>
    <footer><sf-store-footer /></footer>
    <!-- Dentro do layout para herdar as cores do template. -->
    <sf-compare-bar />
  `,
})
export class PulseLayout {}

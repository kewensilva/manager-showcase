import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { CompareBar } from '../ui/compare-bar';
import { MainNav } from '../ui/main-nav';
import { StoreBrand } from '../ui/store-brand';
import { StoreFooter } from '../ui/store-footer';
import { WhatsappLink } from '../ui/whatsapp-link';

/** Neon: fundo preto, cor da loja vibrante, cards escuros com borda fina. */
@Component({
  selector: 'sf-neon-layout',
  imports: [
    RouterOutlet,
    MainNav,
    StoreBrand,
    StoreFooter,
    WhatsappLink,
    CompareBar,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      min-height: 100dvh;
      background: var(--page-bg);
      color: #f4f4f5;
      font-family:
        'Poppins',
        system-ui,
        -apple-system,
        'Segoe UI',
        sans-serif;
      color-scheme: dark;
      --page-bg: #050505;
      --card-bg: #111112;
      --card-border: #26262a;
      --card-radius: 16px;
      --card-min: 230px;
      --button-radius: 10px;
      --field-bg: #161618;
      --field-border: #34343a;
      --bar-bg: #161618;
      --bar-fg: #f4f4f5;
      --badge-free: #4ade80;
      --best-color: var(--store-primary);
      --brand-size: 24px;
      --brand-spacing: -0.03em;
      --glow: color-mix(in srgb, var(--store-primary) 45%, transparent);
    }
    header {
      position: sticky;
      top: 0;
      z-index: 20;
      background: rgb(5 5 5 / 0.85);
      backdrop-filter: blur(12px);
      border-bottom: 1px solid #1d1d20;
    }
    .bar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px 24px;
      max-width: 1240px;
      margin: 0 auto;
      padding: 12px 16px;
      --nav-accent: var(--store-primary);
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
      border-top: 1px solid #1d1d20;
      background: #0a0a0b;
    }
  `,
  template: `
    <header>
      <div class="bar">
        <sf-store-brand />
        <sf-main-nav />
        <sf-whatsapp-link label="WhatsApp" />
      </div>
    </header>
    <main><router-outlet /></main>
    <footer><sf-store-footer /></footer>
    <!-- Dentro do layout para herdar as cores do template. -->
    <sf-compare-bar />
  `,
})
export class NeonLayout {}

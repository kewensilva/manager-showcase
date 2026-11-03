import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { CompareBar } from '../ui/compare-bar';
import { MainNav } from '../ui/main-nav';
import { StoreBrand } from '../ui/store-brand';
import { StoreFooter } from '../ui/store-footer';
import { WhatsappLink } from '../ui/whatsapp-link';

/** Impacto: fundo escuro na cor secundária, tipografia forte na primária. */
@Component({
  selector: 'sf-bold-layout',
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
      color: #f5f5f5;
      font-family: 'Arial Narrow', Arial, system-ui, sans-serif;
      color-scheme: dark;
      --page-bg: color-mix(in srgb, var(--store-secondary) 92%, #000);
      --bar-bg: color-mix(in srgb, var(--store-secondary) 80%, #000);
      --bar-fg: #f5f5f5;
      --badge-free: #4ade80;
      --card-bg: color-mix(in srgb, var(--store-secondary) 70%, #fff 6%);
      --card-border: color-mix(in srgb, var(--store-primary) 40%, transparent);
      --card-radius: 4px;
      --button-radius: 4px;
      --field-bg: rgb(255 255 255 / 0.06);
      --field-border: rgb(255 255 255 / 0.25);
      --brand-size: 24px;
      --brand-spacing: 0.06em;
      --brand-transform: uppercase;
      --nav-accent: var(--store-primary);
    }
    header {
      border-bottom: 4px solid var(--store-primary);
    }
    header div {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      max-width: 1180px;
      margin: 0 auto;
      padding: 18px 16px;
      text-transform: uppercase;
    }
    main {
      flex: 1;
    }
    .footer {
      margin-top: 48px;
      border-top: 1px solid rgb(255 255 255 / 0.12);
    }
  `,
  template: `
    <header>
      <div>
        <sf-store-brand />
        <sf-main-nav />
      </div>
    </header>
    <main><router-outlet /></main>
    <div class="footer"><sf-store-footer /></div>
    <sf-whatsapp-link class="floating" label="WhatsApp" />
    <!-- Dentro do layout para herdar as cores do template. -->
    <sf-compare-bar />
  `,
})
export class BoldLayout {}

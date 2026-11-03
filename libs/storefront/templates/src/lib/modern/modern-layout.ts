import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { CompareBar } from '../ui/compare-bar';
import { MainNav } from '../ui/main-nav';
import { StoreBrand } from '../ui/store-brand';
import { StoreFooter } from '../ui/store-footer';
import { WhatsappLink } from '../ui/whatsapp-link';

/** Moderno: cabeçalho fixo translúcido, muito respiro e cantos arredondados. */
@Component({
  selector: 'sf-modern-layout',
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
      color: #111827;
      --page-bg: #fff;
      font-family:
        system-ui,
        -apple-system,
        'Segoe UI',
        sans-serif;
      --card-radius: 20px;
      --card-border: transparent;
      --card-bg: #f3f4f6;
      --card-min: 280px;
      --brand-size: 22px;
      --brand-spacing: -0.02em;
    }
    header {
      position: sticky;
      top: 0;
      z-index: 10;
      background: rgb(255 255 255 / 0.85);
      backdrop-filter: blur(12px);
      border-bottom: 1px solid #eef0f3;
    }
    header div {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      max-width: 1200px;
      margin: 0 auto;
      padding: 14px 20px;
    }
    main {
      flex: 1;
    }
    .footer {
      margin-top: 48px;
      background: #f9fafb;
      border-top: 1px solid #eef0f3;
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
export class ModernLayout {}

import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { CompareBar } from '../ui/compare-bar';
import { MainNav } from '../ui/main-nav';
import { StoreBrand } from '../ui/store-brand';
import { StoreFooter } from '../ui/store-footer';
import { WhatsappLink } from '../ui/whatsapp-link';

/**
 * Aurora: claro e luminoso, cantos generosos, cor da loja em destaques e
 * chamadas para test ride. Rodapé escuro.
 */
@Component({
  selector: 'sf-aurora-layout',
  imports: [
    RouterOutlet,
    RouterLink,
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
      color: #1c1917;
      font-family:
        'Inter',
        system-ui,
        -apple-system,
        'Segoe UI',
        sans-serif;
      --page-bg: #faf9f7;
      --card-bg: #fff;
      --card-border: #ece8e3;
      --card-radius: 22px;
      --card-min: 260px;
      --button-radius: 999px;
      --field-bg: #fff;
      --field-border: #ddd6ce;
      --brand-size: 22px;
      --brand-spacing: -0.02em;
      --surface-tint: color-mix(in srgb, var(--store-primary) 10%, #fff);
    }
    header {
      position: sticky;
      top: 0;
      z-index: 20;
      background: rgb(255 255 255 / 0.9);
      backdrop-filter: blur(14px);
      border-bottom: 1px solid #f0ece7;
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
    }
    .end {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .cta {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      min-height: 42px;
      padding: 0 18px;
      border-radius: 999px;
      background: var(--store-primary);
      color: var(--store-on-primary);
      font-weight: 700;
      text-decoration: none;
      white-space: nowrap;
    }
    .cta span {
      display: inline-grid;
      place-items: center;
      width: 22px;
      height: 22px;
      border-radius: 50%;
      background: var(--store-on-primary);
      color: var(--store-primary);
      font-size: 13px;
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
      background: #141210;
      color: #e7e5e4;
      --card-border: #2c2825;
    }
    @media (max-width: 640px) {
      .end sf-whatsapp-link {
        display: none;
      }
    }
  `,
  template: `
    <header>
      <div class="bar">
        <sf-store-brand />
        <sf-main-nav />
        <div class="end">
          <sf-whatsapp-link label="WhatsApp" />
          <a class="cta" routerLink="/contato"
            >Agendar test ride <span aria-hidden="true">→</span></a
          >
        </div>
      </div>
    </header>
    <main><router-outlet /></main>
    <footer><sf-store-footer /></footer>
    <!-- Dentro do layout para herdar as cores do template. -->
    <sf-compare-bar />
  `,
})
export class AuroraLayout {}

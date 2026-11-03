import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { formatPhone } from '../data/format';
import { StoreContext } from '../data/store-context';
import { CompareBar } from '../ui/compare-bar';
import { MainNav } from '../ui/main-nav';
import { StoreBrand } from '../ui/store-brand';
import { StoreFooter } from '../ui/store-footer';
import { WhatsappLink } from '../ui/whatsapp-link';

/** Clássico: barra de contato, cabeçalho claro e rodapé na cor secundária. */
@Component({
  selector: 'sf-classic-layout',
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
      color: #1f2328;
      font-family: Georgia, 'Times New Roman', serif;
      --page-bg: #f7f7f5;
      --card-radius: 6px;
      --button-radius: 6px;
    }
    .topbar {
      background: var(--store-secondary);
      color: #fff;
      font:
        13px/1 system-ui,
        sans-serif;
    }
    .topbar div,
    header div {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      max-width: 1120px;
      margin: 0 auto;
      padding: 10px 16px;
    }
    header {
      background: #fff;
      border-bottom: 3px solid var(--store-primary);
      font-family: system-ui, sans-serif;
    }
    header div {
      padding: 16px;
    }
    main {
      flex: 1;
    }
    .footer {
      background: var(--store-secondary);
      color: #fff;
      font-family: system-ui, sans-serif;
    }
  `,
  template: `
    @let s = context.store();
    <div class="topbar">
      <div>
        <span>{{
          s.city
            ? s.city + (s.state ? ' - ' + s.state : '')
            : 'Mobilidade elétrica'
        }}</span>
        @if (s.whatsappNumber) {
          <span>WhatsApp {{ phone(s.whatsappNumber) }}</span>
        }
      </div>
    </div>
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
export class ClassicLayout {
  protected readonly context = inject(StoreContext);
  protected readonly phone = formatPhone;
}

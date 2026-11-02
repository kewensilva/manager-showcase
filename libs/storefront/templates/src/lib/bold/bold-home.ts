import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { StoreContext } from '../data/store-context';
import { FeaturedProducts } from '../ui/featured-products';
import { WhatsappLink } from '../ui/whatsapp-link';

@Component({
  selector: 'sf-bold-home',
  imports: [RouterLink, FeaturedProducts, WhatsappLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    section {
      max-width: 1180px;
      margin: 0 auto;
      padding: 48px 16px 0;
    }
    .hero {
      display: grid;
      gap: 20px;
      padding-top: 64px;
    }
    .kicker {
      color: var(--store-primary);
      font-weight: 700;
      letter-spacing: 0.2em;
      text-transform: uppercase;
    }
    h1 {
      margin: 0;
      font-size: clamp(44px, 10vw, 112px);
      line-height: 0.9;
      text-transform: uppercase;
    }
    h1 span {
      color: var(--store-primary);
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
    }
    .primary {
      display: inline-flex;
      align-items: center;
      min-height: 52px;
      padding: 0 28px;
      border-radius: 4px;
      background: var(--store-primary);
      color: #000;
      font-weight: 800;
      text-transform: uppercase;
      text-decoration: none;
    }
    h2 {
      margin: 0 0 20px;
      font-size: 36px;
      text-transform: uppercase;
    }
    .about {
      padding-left: 20px;
      border-left: 4px solid var(--store-primary);
      font-size: 18px;
      line-height: 1.6;
    }
  `,
  template: `
    @let s = context.store();
    <section class="hero">
      <span class="kicker">{{ s.name }}</span>
      <h1>Acelere no <span>elétrico</span></h1>
      <div class="actions">
        <a class="primary" routerLink="/veiculos">Ver ofertas</a>
        <sf-whatsapp-link />
      </div>
    </section>

    <section>
      <h2>Ofertas em destaque</h2>
      <sf-featured-products [limit]="6" />
    </section>

    @if (s.about) {
      <section>
        <p class="about">{{ s.about }}</p>
      </section>
    }
  `,
})
export class BoldHome {
  protected readonly context = inject(StoreContext);
}

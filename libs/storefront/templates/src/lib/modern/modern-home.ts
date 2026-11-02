import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { StoreContext } from '../data/store-context';
import { FeaturedProducts } from '../ui/featured-products';
import { StoreImage } from '../ui/store-image';
import { WhatsappLink } from '../ui/whatsapp-link';

@Component({
  selector: 'sf-modern-home',
  imports: [RouterLink, FeaturedProducts, StoreImage, WhatsappLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .hero {
      position: relative;
      display: grid;
      min-height: min(70dvh, 560px);
      margin: 16px;
      border-radius: 28px;
      overflow: hidden;
      color: #fff;
    }
    .hero sf-image {
      position: absolute;
      inset: 0;
      height: 100%;
    }
    .overlay {
      position: relative;
      align-self: end;
      display: grid;
      gap: 16px;
      padding: clamp(24px, 5vw, 56px);
      background: linear-gradient(transparent, rgb(0 0 0 / 0.65));
    }
    h1 {
      margin: 0;
      max-width: 14ch;
      font-size: clamp(36px, 7vw, 72px);
      line-height: 1;
      letter-spacing: -0.03em;
    }
    .overlay p {
      margin: 0;
      max-width: 48ch;
      font-size: 18px;
      opacity: 0.9;
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
    }
    .primary {
      display: inline-flex;
      align-items: center;
      min-height: 48px;
      padding: 0 24px;
      border-radius: 999px;
      background: #fff;
      color: #111827;
      font-weight: 700;
      text-decoration: none;
    }
    section {
      max-width: 1200px;
      margin: 0 auto;
      padding: 56px 20px 0;
    }
    .head {
      display: flex;
      flex-wrap: wrap;
      align-items: baseline;
      justify-content: space-between;
      gap: 8px;
      margin-bottom: 24px;
    }
    h2 {
      margin: 0;
      font-size: 32px;
      letter-spacing: -0.02em;
    }
    .head a {
      color: var(--store-primary);
      font-weight: 700;
      text-decoration: none;
    }
    .about {
      padding: 40px;
      border-radius: 28px;
      background: var(--store-secondary);
      color: #fff;
      font-size: 18px;
      line-height: 1.7;
    }
  `,
  template: `
    @let s = context.store();
    <div class="hero">
      <sf-image
        [src]="context.theme().bannerUrl"
        [alt]="s.name"
        ratio="auto"
        [eager]="true"
      />
      <div class="overlay">
        <h1>Mobilidade elétrica sem complicação</h1>
        <p>{{ s.name }}{{ s.city ? ' · ' + s.city : '' }}</p>
        <div class="actions">
          <a class="primary" routerLink="/veiculos">Explorar veículos</a>
          <sf-whatsapp-link />
        </div>
      </div>
    </div>

    <section>
      <div class="head">
        <h2>Destaques</h2>
        <a routerLink="/veiculos">Ver todos →</a>
      </div>
      <sf-featured-products [limit]="4" />
    </section>

    @if (s.about) {
      <section>
        <p class="about">{{ s.about }}</p>
      </section>
    }
  `,
})
export class ModernHome {
  protected readonly context = inject(StoreContext);
}

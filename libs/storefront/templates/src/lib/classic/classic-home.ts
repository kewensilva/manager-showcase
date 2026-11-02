import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { StoreContext } from '../data/store-context';
import { FeaturedProducts } from '../ui/featured-products';
import { StoreImage } from '../ui/store-image';
import { WhatsappLink } from '../ui/whatsapp-link';

@Component({
  selector: 'sf-classic-home',
  imports: [RouterLink, FeaturedProducts, StoreImage, WhatsappLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    section {
      max-width: 1120px;
      margin: 0 auto;
      padding: 40px 16px;
    }
    .hero {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(300px, 100%), 1fr));
      gap: 32px;
      align-items: center;
    }
    h1 {
      margin: 0 0 12px;
      font-size: clamp(30px, 5vw, 44px);
      line-height: 1.1;
    }
    .lead {
      margin: 0 0 24px;
      font:
        18px/1.6 system-ui,
        sans-serif;
      opacity: 0.85;
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
      font-family: system-ui, sans-serif;
    }
    .primary {
      display: inline-flex;
      align-items: center;
      min-height: 48px;
      padding: 0 22px;
      border-radius: 6px;
      background: var(--store-primary);
      color: #fff;
      font-weight: 700;
      text-decoration: none;
    }
    sf-image {
      border-radius: 6px;
      box-shadow: 0 10px 30px rgb(0 0 0 / 0.12);
    }
    h2 {
      margin: 0 0 20px;
      padding-bottom: 8px;
      border-bottom: 1px solid #d6d3cb;
      font-size: 26px;
    }
    .about {
      font:
        17px/1.7 system-ui,
        sans-serif;
      max-width: 760px;
    }
  `,
  template: `
    @let s = context.store();
    <section class="hero">
      <div>
        <h1>{{ s.name }}</h1>
        <p class="lead">
          Motos, scooters e bicicletas elétricas{{
            s.city ? ' em ' + s.city : ''
          }}. Atendimento próximo, test ride e as melhores condições.
        </p>
        <div class="actions">
          <a class="primary" routerLink="/veiculos">Ver veículos</a>
          <sf-whatsapp-link />
        </div>
      </div>
      <sf-image
        [src]="context.theme().bannerUrl"
        [alt]="s.name"
        ratio="16 / 10"
        [eager]="true"
      />
    </section>

    <section>
      <h2>Destaques</h2>
      <sf-featured-products [limit]="6" />
    </section>

    @if (s.about) {
      <section>
        <h2>Sobre a loja</h2>
        <p class="about">{{ s.about }}</p>
      </section>
    }
  `,
})
export class ClassicHome {
  protected readonly context = inject(StoreContext);
}

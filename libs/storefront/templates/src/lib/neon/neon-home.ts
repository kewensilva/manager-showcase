import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { LIMITS } from '@manager-showcase/shared/vehicle';
import { StoreContext } from '../data/store-context';
import { FaqSection } from '../home/faq-section';
import { HomeCatalog } from '../home/home-catalog';
import { ProductCard } from '../ui/product-card';
import { StoreImage } from '../ui/store-image';

@Component({
  selector: 'sf-neon-home',
  imports: [RouterLink, ProductCard, StoreImage, FaqSection],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    section {
      max-width: 1240px;
      margin: 0 auto;
      padding: 56px 16px 0;
    }
    h2 {
      margin: 0 0 20px;
      font-size: clamp(26px, 3.4vw, 36px);
      letter-spacing: -0.02em;
    }
    h2 em,
    h1 em {
      font-style: normal;
      color: var(--store-primary);
    }
    .banner {
      position: relative;
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(380px, 100%), 1fr));
      align-items: center;
      gap: 24px;
      overflow: hidden;
      margin-top: 24px;
      padding: clamp(24px, 5vw, 56px);
      border: 1px solid var(--card-border);
      border-radius: 28px;
      background:
        radial-gradient(circle at 15% 50%, var(--glow), transparent 45%),
        #0c0c0d;
    }
    .banner::after {
      content: '';
      position: absolute;
      top: 24px;
      right: -40px;
      width: 260px;
      height: 28px;
      background: repeating-linear-gradient(
        -60deg,
        var(--store-primary) 0 14px,
        transparent 14px 28px
      );
      opacity: 0.85;
    }
    @media (max-width: 640px) {
      .banner::after {
        display: none;
      }
    }
    .banner sf-image {
      position: relative;
      z-index: 1;
      border-radius: 20px;
      box-shadow:
        0 0 0 1px var(--card-border),
        0 30px 80px var(--glow);
    }
    h1 {
      position: relative;
      z-index: 1;
      margin: 0 0 16px;
      font-size: clamp(36px, 5.6vw, 64px);
      line-height: 1.05;
      letter-spacing: -0.035em;
    }
    .banner p {
      position: relative;
      z-index: 1;
      max-width: 460px;
      margin: 0 0 24px;
      line-height: 1.6;
      opacity: 0.75;
    }
    .actions {
      position: relative;
      z-index: 1;
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
    }
    .btn {
      display: inline-flex;
      align-items: center;
      min-height: 48px;
      padding: 0 22px;
      border-radius: 10px;
      font-weight: 700;
      text-decoration: none;
    }
    .btn.primary {
      background: var(--store-primary);
      color: var(--store-on-primary);
      box-shadow: 0 0 24px var(--glow);
    }
    .btn.ghost {
      border: 1px solid var(--card-border);
      color: inherit;
    }
    .brands {
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      gap: 12px;
    }
    .brands span {
      min-width: 140px;
      padding: 16px 24px;
      border: 1px solid var(--card-border);
      border-radius: 14px;
      background: var(--card-bg);
      font-size: 20px;
      font-weight: 800;
      font-style: italic;
      letter-spacing: 0.02em;
      text-align: center;
      text-transform: uppercase;
      opacity: 0.8;
    }
    .tiles {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(240px, 100%), 1fr));
      gap: 16px;
    }
    .tile {
      display: grid;
      grid-template-columns: 1fr 1.2fr;
      align-items: center;
      overflow: hidden;
      min-height: 120px;
      border-radius: 16px;
      background: var(--store-primary);
      color: var(--store-on-primary);
      text-decoration: none;
      transition: transform 0.15s;
    }
    .tile:hover {
      transform: translateY(-3px);
    }
    .tile sf-image {
      height: 100%;
      background: transparent;
    }
    .tile div {
      display: grid;
      gap: 2px;
      padding: 16px;
      text-align: right;
    }
    .tile strong {
      font-size: 22px;
    }
    .tile span {
      font-size: 13px;
      opacity: 0.8;
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(240px, 100%), 1fr));
      gap: 16px;
    }
    .license {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(320px, 100%), 1fr));
      align-items: center;
      gap: 24px;
      padding: clamp(24px, 5vw, 48px);
      border-radius: 28px;
      background:
        linear-gradient(120deg, #111 40%, transparent),
        repeating-linear-gradient(45deg, #141416 0 18px, #0d0d0e 18px 36px);
      border: 1px solid var(--card-border);
    }
    .license h2 {
      margin-bottom: 12px;
      font-size: clamp(30px, 4.4vw, 48px);
      line-height: 1.05;
    }
    .license p {
      margin: 0 0 20px;
      line-height: 1.6;
      opacity: 0.75;
    }
    .license ul {
      display: grid;
      gap: 10px;
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .license li {
      padding: 14px 16px;
      border: 1px solid var(--card-border);
      border-radius: 12px;
      background: rgb(0 0 0 / 0.5);
    }
    .license li strong {
      color: var(--store-primary);
    }
    .head {
      display: flex;
      flex-wrap: wrap;
      align-items: baseline;
      justify-content: space-between;
      gap: 8px 16px;
    }
    .head a {
      color: var(--store-primary);
      font-weight: 700;
      text-decoration: none;
    }
  `,
  template: `
    @let s = context.store();
    @let hero = catalog.hero();
    <section>
      <div class="banner">
        <div>
          <h1>Mobilidade elétrica, <em>do seu jeito</em>.</h1>
          <p>
            {{
              s.about ||
                'Escolha, compare e saia rodando: motos, scooters e bikes elétricas.'
            }}
          </p>
          <div class="actions">
            <a class="btn primary" routerLink="/veiculos">Ver ofertas</a>
            <a class="btn ghost" routerLink="/comparar">Comparar modelos</a>
          </div>
        </div>
        <sf-image
          [src]="context.theme().bannerUrl || hero?.cover?.url"
          [alt]="hero?.name ?? s.name"
          ratio="16 / 10"
          [eager]="true"
        />
      </div>
    </section>

    @if (catalog.brands().length > 1) {
      <section aria-label="Marcas">
        <div class="brands">
          @for (brand of catalog.brands(); track brand) {
            <span>{{ brand }}</span>
          }
        </div>
      </section>
    }

    @if (catalog.categories().length) {
      <section>
        <h2>Encontre por <em>categoria</em></h2>
        <div class="tiles">
          @for (c of catalog.categories(); track c.category) {
            <a
              class="tile"
              routerLink="/veiculos"
              [queryParams]="{ category: c.category }"
            >
              <sf-image [src]="c.coverUrl" alt="" ratio="auto" />
              <div>
                <strong>{{ c.label }}</strong>
                <span
                  >{{ c.count }}
                  {{ c.count === 1 ? 'modelo' : 'modelos' }}</span
                >
              </div>
            </a>
          }
        </div>
      </section>
    }

    <section>
      <div class="head">
        <h2>Ofertas em <em>destaque</em></h2>
        <a routerLink="/veiculos">Ver todos →</a>
      </div>
      @if (featured().length) {
        <div class="grid">
          @for (p of featured(); track p.slug) {
            <sf-product-card [product]="p" />
          }
        </div>
      } @else if (catalog.loaded()) {
        <p>Em breve novos veículos por aqui.</p>
      }
    </section>

    <section>
      <div class="license">
        <div>
          <h2>Sem CNH? <em>Sem problema.</em></h2>
          <p>
            Bicicletas elétricas e autopropelidos que seguem a Resolução CONTRAN
            996/2023 dispensam habilitação, placa e licenciamento.
          </p>
          <a
            class="btn primary"
            routerLink="/veiculos"
            [queryParams]="{ license: 'none' }"
            >Ver modelos sem CNH
            @if (catalog.noLicenseCount()) {
              ({{ catalog.noLicenseCount() }})
            }
          </a>
        </div>
        <ul>
          <li>
            <strong>Bicicleta elétrica:</strong> pedal assistido, sem
            acelerador, até {{ limits.ebike.powerW }} W e
            {{ limits.ebike.speedKmh }} km/h.
          </li>
          <li>
            <strong>Autopropelido:</strong> até
            {{ limits.selfPropelled.powerW }} W,
            {{ limits.selfPropelled.speedKmh }} km/h,
            {{ limits.selfPropelled.widthCm }} cm de largura e
            {{ limits.selfPropelled.wheelbaseCm }} cm entre eixos.
          </li>
          <li>
            <strong>Ciclomotor:</strong> até {{ limits.moped.powerW / 1000 }} kW
            e {{ limits.moped.speedKmh }} km/h — exige ACC ou CNH A e placa.
          </li>
        </ul>
      </div>
    </section>

    <section>
      <h2>Dúvidas <em>frequentes</em></h2>
      <sf-faq />
    </section>
  `,
})
export class NeonHome {
  protected readonly context = inject(StoreContext);
  protected readonly catalog = inject(HomeCatalog);
  protected readonly featured = computed(() => this.catalog.featured(8));
  protected readonly limits = LIMITS;
}

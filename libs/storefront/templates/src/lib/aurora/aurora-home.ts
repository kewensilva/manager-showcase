import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { REGULATORY_INFO } from '@manager-showcase/shared/vehicle';
import { formatPrice } from '../data/format';
import { StoreContext } from '../data/store-context';
import { FaqSection } from '../home/faq-section';
import { HomeCatalog } from '../home/home-catalog';
import { LeadForm } from '../ui/lead-form';
import { ProductCard } from '../ui/product-card';
import { RegulatoryBadge } from '../ui/regulatory-badge';
import { StoreImage } from '../ui/store-image';

@Component({
  selector: 'sf-aurora-home',
  imports: [
    RouterLink,
    ProductCard,
    StoreImage,
    LeadForm,
    FaqSection,
    RegulatoryBadge,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    section {
      max-width: 1240px;
      margin: 0 auto;
      padding: 72px 16px 0;
    }
    h2 {
      margin: 0 0 8px;
      font-size: clamp(28px, 4vw, 42px);
      line-height: 1.1;
      letter-spacing: -0.03em;
      text-align: center;
    }
    h2 em,
    h1 em {
      font-style: normal;
      color: var(--store-primary);
    }
    .lead {
      max-width: 620px;
      margin: 0 auto 32px;
      text-align: center;
      opacity: 0.7;
    }
    .hero {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(420px, 100%), 1fr));
      align-items: center;
      gap: 32px;
      padding-top: 48px;
    }
    h1 {
      margin: 0;
      font-size: clamp(40px, 6.4vw, 76px);
      line-height: 1.02;
      letter-spacing: -0.045em;
    }
    .hero p {
      max-width: 460px;
      margin: 20px 0 28px;
      font-size: 18px;
      line-height: 1.6;
      opacity: 0.75;
    }
    .buttons {
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
    }
    .btn {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      min-height: 50px;
      padding: 0 24px;
      border-radius: 999px;
      font-weight: 700;
      text-decoration: none;
    }
    .btn.primary {
      background: var(--store-primary);
      color: var(--store-on-primary);
    }
    .btn.dark {
      background: #1c1917;
      color: #fff;
    }
    .trust {
      margin-top: 28px;
      font-size: 14px;
      opacity: 0.7;
    }
    .stage {
      position: relative;
      padding: 24px;
    }
    .stage::before {
      content: '';
      position: absolute;
      inset: 4% 8% 10%;
      border-radius: 50%;
      background: radial-gradient(
        circle,
        color-mix(in srgb, var(--store-primary) 28%, transparent),
        transparent 70%
      );
    }
    .stage sf-image {
      position: relative;
      border-radius: 28px;
      box-shadow: 0 30px 60px rgb(28 25 23 / 0.15);
    }
    .chips {
      position: absolute;
      top: 40px;
      right: 0;
      display: grid;
      gap: 10px;
      padding: 14px 16px;
      border-radius: 18px;
      background: #fff;
      box-shadow: 0 12px 30px rgb(0 0 0 / 0.12);
    }
    .chips div {
      display: grid;
      text-align: center;
    }
    .chips strong {
      font-size: 22px;
    }
    .chips span {
      font-size: 11px;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      opacity: 0.6;
    }
    .hero-name {
      position: absolute;
      left: 40px;
      bottom: 40px;
      display: grid;
      gap: 6px;
      padding: 12px 16px;
      border-radius: 16px;
      background: rgb(255 255 255 / 0.92);
      color: inherit;
      font-weight: 700;
      text-decoration: none;
    }
    .benefits {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(220px, 100%), 1fr));
      gap: 28px 20px;
      align-items: start;
    }
    .benefit {
      display: grid;
      gap: 8px;
    }
    .benefit .icon {
      display: grid;
      place-items: center;
      width: 44px;
      height: 44px;
      border-radius: 50%;
      background: var(--surface-tint);
      color: var(--store-primary);
      font-size: 20px;
    }
    .benefit h3 {
      margin: 4px 0 0;
      font-size: 17px;
    }
    .benefit p {
      margin: 0;
      font-size: 14px;
      line-height: 1.55;
      opacity: 0.7;
    }
    .ready {
      display: grid;
      align-content: space-between;
      gap: 16px;
      min-height: 180px;
      padding: 24px;
      border-radius: 22px;
      background: var(--store-primary);
      color: var(--store-on-primary);
    }
    .ready h3 {
      margin: 0;
      font-size: 28px;
      line-height: 1.05;
    }
    .ready a {
      justify-self: start;
      padding: 10px 18px;
      border-radius: 999px;
      background: #1c1917;
      color: #fff;
      font-weight: 700;
      text-decoration: none;
    }
    .picks {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(250px, 100%), 1fr));
      gap: 20px;
      padding: 28px;
      border-radius: 32px;
      background: var(--surface-tint);
    }
    .center {
      display: flex;
      justify-content: center;
      margin-top: 24px;
    }
    .testride {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(380px, 100%), 1fr));
      overflow: hidden;
      border-radius: 32px;
      background: #1c1917;
      color: #f5f5f4;
    }
    .testride sf-image {
      min-height: 260px;
      --img-position: 70% center;
    }
    .testride .form {
      display: grid;
      gap: 12px;
      padding: clamp(24px, 4vw, 48px);
      --field-bg: #26221f;
      --field-border: #45403c;
    }
    .testride h2 {
      text-align: left;
      color: #fff;
    }
    .testride p {
      margin: 0 0 8px;
      opacity: 0.75;
    }
    .compare {
      overflow-x: auto;
      border: 1px solid var(--card-border);
      border-radius: 22px;
      background: #fff;
    }
    .compare table {
      width: 100%;
      min-width: 560px;
      border-collapse: collapse;
    }
    .compare th,
    .compare td {
      padding: 14px 18px;
      border-bottom: 1px solid var(--card-border);
      text-align: left;
    }
    .compare thead th {
      font-size: 16px;
    }
    .compare tbody th {
      font-weight: 500;
      opacity: 0.7;
    }
  `,
  template: `
    @let s = context.store();
    @let hero = catalog.hero();
    <section class="hero">
      <div>
        <h1>Encontre seu próximo <em>elétrico</em> hoje.</h1>
        <p>
          {{
            s.about ||
              'Motos, scooters e bikes elétricas para rodar com economia, sem barulho e sem combustível.'
          }}
        </p>
        <div class="buttons">
          <a class="btn primary" routerLink="/veiculos">Ver veículos →</a>
          <a class="btn dark" routerLink="/contato">Agendar test ride</a>
        </div>
        @if (catalog.products().length) {
          <p class="trust">
            {{ catalog.products().length }} modelos na vitrine
            @if (catalog.noLicenseCount()) {
              · {{ catalog.noLicenseCount() }} dispensam CNH
            }
          </p>
        }
      </div>
      <div class="stage">
        <sf-image
          [src]="context.theme().bannerUrl || hero?.cover?.url"
          [alt]="hero?.name ?? s.name"
          ratio="5 / 4"
          [eager]="true"
        />
        @if (hero && (hero.rangeKm || hero.topSpeedKmh)) {
          <div class="chips" aria-label="Destaques do modelo">
            @if (hero.rangeKm) {
              <div>
                <strong>{{ hero.rangeKm }}</strong
                ><span>km de autonomia</span>
              </div>
            }
            @if (hero.topSpeedKmh) {
              <div>
                <strong>{{ hero.topSpeedKmh }}</strong
                ><span>km/h máx.</span>
              </div>
            }
          </div>
          <a class="hero-name" [routerLink]="['/veiculos', hero.slug]">
            {{ hero.name }} · {{ price(hero.price) }}
            <sf-regulatory-badge [value]="hero.regulatoryClass" />
          </a>
        }
      </div>
    </section>

    <section>
      <h2>Escolha com <em>segurança</em>.</h2>
      <p class="lead">
        Tudo o que você precisa saber antes de comprar, em cada veículo.
      </p>
      <div class="benefits">
        <div class="benefit">
          <span class="icon" aria-hidden="true">🪪</span>
          <h3>Precisa de CNH?</h3>
          <p>
            Cada modelo mostra o enquadramento na Resolução CONTRAN 996 e o que
            ela exige.
          </p>
        </div>
        <div class="benefit">
          <span class="icon" aria-hidden="true">⚡</span>
          <h3>Ficha técnica completa</h3>
          <p>Autonomia, bateria, recarga, freios, dimensões e garantia.</p>
        </div>
        <div class="benefit">
          <span class="icon" aria-hidden="true">⇄</span>
          <h3>Compare lado a lado</h3>
          <p>Até 4 modelos com o melhor valor de cada item destacado.</p>
        </div>
        <div class="ready">
          <h3>Pronto para rodar?</h3>
          <a routerLink="/contato">Agendar test ride</a>
        </div>
      </div>
    </section>

    <section>
      <h2>Nossos <em>destaques</em></h2>
      <p class="lead">Selecionados pela loja: autonomia, preço e estilo.</p>
      @if (picks().length) {
        <div class="picks">
          @for (p of picks(); track p.slug) {
            <sf-product-card [product]="p" />
          }
        </div>
        <div class="center">
          <a class="btn dark" routerLink="/veiculos">Ver todos os veículos</a>
        </div>
      } @else if (catalog.loaded()) {
        <p class="lead">Em breve novos veículos por aqui.</p>
      }
    </section>

    <section>
      <div class="testride">
        <sf-image
          [src]="picks()[1]?.cover?.url ?? hero?.cover?.url"
          alt=""
          ratio="auto"
        />
        <div class="form">
          <h2>Agende um <em>test ride</em>.</h2>
          <p>Deixe seu contato e a loja retorna para combinar o horário.</p>
          <sf-lead-form
            submitLabel="Quero fazer o test ride"
            initialMessage="Olá! Quero agendar um test ride."
          />
        </div>
      </div>
    </section>

    @if (picks().length >= 2) {
      <section>
        <h2>Compare de <em>2 a 4</em> modelos</h2>
        <p class="lead">
          Um resumo dos destaques. No comparador, a ficha inteira.
        </p>
        <div class="compare">
          <table>
            <thead>
              <tr>
                <th scope="col"><span class="sr-only">Item</span></th>
                @for (p of picks(); track p.slug) {
                  <th scope="col">{{ p.name }}</th>
                }
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">Autonomia</th>
                @for (p of picks(); track p.slug) {
                  <td>{{ p.rangeKm ? p.rangeKm + ' km' : '—' }}</td>
                }
              </tr>
              <tr>
                <th scope="row">Velocidade máxima</th>
                @for (p of picks(); track p.slug) {
                  <td>{{ p.topSpeedKmh ? p.topSpeedKmh + ' km/h' : '—' }}</td>
                }
              </tr>
              <tr>
                <th scope="row">Habilitação</th>
                @for (p of picks(); track p.slug) {
                  <td>{{ license(p.regulatoryClass) }}</td>
                }
              </tr>
              <tr>
                <th scope="row">Preço</th>
                @for (p of picks(); track p.slug) {
                  <td>
                    <strong>{{ price(p.price) }}</strong>
                  </td>
                }
              </tr>
            </tbody>
          </table>
        </div>
        <div class="center">
          <a
            class="btn primary"
            routerLink="/comparar"
            [queryParams]="{ v: pickSlugs() }"
            >Comparar ficha completa →</a
          >
        </div>
      </section>
    }

    <section>
      <h2>Perguntas <em>frequentes</em></h2>
      <p class="lead">O que mais nos perguntam antes da compra.</p>
      <sf-faq />
    </section>
  `,
})
export class AuroraHome {
  protected readonly context = inject(StoreContext);
  protected readonly catalog = inject(HomeCatalog);
  protected readonly price = formatPrice;
  protected readonly picks = computed(() => this.catalog.featured(3));
  protected readonly pickSlugs = computed(() =>
    this.picks()
      .map((p) => p.slug)
      .join(','),
  );

  protected license(value: keyof typeof REGULATORY_INFO | null): string {
    return value ? REGULATORY_INFO[value].badge : '—';
  }
}

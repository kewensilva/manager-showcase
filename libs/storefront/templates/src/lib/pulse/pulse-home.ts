import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { CATEGORY_LABELS, formatPrice } from '../data/format';
import { StoreContext } from '../data/store-context';
import { FaqSection } from '../home/faq-section';
import { HomeCatalog } from '../home/home-catalog';
import { CompareToggle } from '../ui/compare-toggle';
import { StoreImage } from '../ui/store-image';

@Component({
  selector: 'sf-pulse-home',
  imports: [RouterLink, StoreImage, CompareToggle, FaqSection],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    section {
      max-width: 1240px;
      margin: 0 auto;
      padding: 56px 16px 0;
    }
    .display,
    h1,
    h2 {
      font-family: var(--display);
      font-stretch: condensed;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: -0.01em;
    }
    h2 {
      margin: 0 0 20px;
      font-size: clamp(28px, 4vw, 40px);
      line-height: 1;
    }
    em {
      font-style: normal;
      color: var(--store-primary);
    }
    .hero {
      display: grid;
      grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr) auto;
      align-items: center;
      gap: 24px;
      padding-top: 32px;
    }
    @media (max-width: 900px) {
      .hero {
        grid-template-columns: 1fr;
      }
    }
    .kicker {
      margin: 0 0 12px;
      color: var(--store-primary);
      font-size: 13px;
      font-weight: 800;
      letter-spacing: 0.12em;
      text-transform: uppercase;
    }
    h1 {
      margin: 0;
      /* Sem fonte condensada instalada, a palavra mais longa precisa caber. */
      font-size: clamp(40px, 5.4vw, 88px);
      line-height: 0.92;
      overflow-wrap: anywhere;
    }
    @media (max-width: 900px) {
      h1 {
        font-size: clamp(40px, 13vw, 88px);
      }
    }
    .hero p {
      max-width: 420px;
      margin: 20px 0 28px;
      line-height: 1.6;
      opacity: 0.7;
    }
    .buttons {
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
    }
    .btn {
      display: inline-flex;
      align-items: center;
      min-height: 46px;
      padding: 0 22px;
      border-radius: 999px;
      font-weight: 800;
      text-decoration: none;
    }
    .btn.primary {
      background: var(--store-primary);
      color: var(--store-on-primary);
    }
    .btn.ghost {
      border: 1px solid var(--card-border);
      color: inherit;
    }
    .hero sf-image {
      border-radius: 20px;
      filter: saturate(1.05) contrast(1.05);
    }
    .perks {
      display: grid;
      gap: 12px;
    }
    .perk {
      display: grid;
      gap: 4px;
      max-width: 200px;
      padding: 14px;
      border: 1px solid var(--card-border);
      border-radius: 14px;
      background: var(--card-bg);
      font-size: 13px;
    }
    .perk strong {
      font-size: 14px;
    }
    @media (max-width: 900px) {
      .perks {
        grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
      }
      .perk {
        max-width: none;
      }
    }
    .finder {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(320px, 100%), 1fr));
      gap: 12px;
      padding: 10px;
      border: 1px solid var(--card-border);
      border-radius: 999px;
      background: var(--card-bg);
    }
    @media (max-width: 720px) {
      .finder {
        border-radius: 22px;
      }
    }
    .finder form {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 0 8px 0 16px;
      border-radius: 999px;
      background: var(--field-bg);
    }
    .finder input {
      flex: 1;
      min-width: 0;
      min-height: 44px;
      border: 0;
      background: none;
      color: inherit;
      font: inherit;
      outline: none;
    }
    .pills {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px;
    }
    .pills a {
      padding: 10px 16px;
      border-radius: 999px;
      background: var(--field-bg);
      color: inherit;
      font-size: 14px;
      font-weight: 700;
      text-decoration: none;
    }
    .pills a.on {
      background: var(--store-primary);
      color: var(--store-on-primary);
    }
    .row {
      display: grid;
      grid-auto-flow: column;
      grid-auto-columns: minmax(220px, 1fr);
      gap: 14px;
      overflow-x: auto;
      padding-bottom: 8px;
      scroll-snap-type: x mandatory;
    }
    .pop {
      display: grid;
      gap: 10px;
      padding: 12px;
      border: 1px solid var(--card-border);
      border-radius: 16px;
      background: var(--card-bg);
      scroll-snap-align: start;
    }
    .pop a {
      display: grid;
      gap: 8px;
      color: inherit;
      text-decoration: none;
    }
    .pop sf-image {
      border-radius: 12px;
    }
    .pop .name {
      font-weight: 800;
    }
    .pop .sub {
      font-size: 13px;
      opacity: 0.6;
    }
    .pop .price {
      font-size: 18px;
      font-weight: 800;
    }
    .cats {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(280px, 100%), 1fr));
      gap: 16px;
    }
    .cat {
      position: relative;
      display: grid;
      align-content: end;
      overflow: hidden;
      min-height: 260px;
      padding: 20px;
      border-radius: 18px;
      background: var(--card-bg);
      color: #fff;
      text-decoration: none;
    }
    .cat sf-image {
      position: absolute;
      inset: 0;
      opacity: 0.55;
    }
    .cat:first-child {
      background: var(--store-primary);
      color: var(--store-on-primary);
    }
    .cat:first-child sf-image {
      opacity: 0.35;
      mix-blend-mode: multiply;
    }
    .cat > * {
      position: relative;
    }
    .cat strong {
      font-family: var(--display);
      font-size: 34px;
      font-weight: 800;
      text-transform: uppercase;
    }
    .cat span {
      font-weight: 600;
    }
    .strip {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(230px, 100%), 1fr));
      gap: 0;
      border: 1px solid var(--card-border);
      border-radius: 18px;
    }
    .strip div {
      display: flex;
      gap: 12px;
      padding: 20px;
    }
    .strip div + div {
      border-left: 1px solid var(--card-border);
    }
    @media (max-width: 960px) {
      .strip div + div {
        border-left: 0;
        border-top: 1px solid var(--card-border);
      }
    }
    .strip b {
      display: block;
    }
    .strip span {
      font-size: 13px;
      opacity: 0.65;
    }
    .strip i {
      font-style: normal;
      font-size: 22px;
      color: var(--store-primary);
    }
    .club {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(320px, 100%), 1fr));
      align-items: center;
      gap: 24px;
      padding: clamp(24px, 4vw, 40px);
      border: 1px solid var(--card-border);
      border-radius: 22px;
      background: linear-gradient(
        120deg,
        color-mix(in srgb, var(--store-primary) 22%, #111) 0%,
        #111 55%
      );
    }
    .club h2 {
      margin: 0 0 8px;
    }
    .club p {
      margin: 0;
      opacity: 0.75;
    }
    .club .buttons {
      justify-content: flex-end;
    }
  `,
  template: `
    @let s = context.store();
    @let hero = catalog.hero();
    <section class="hero">
      <div>
        <p class="kicker">{{ s.name }} · mobilidade elétrica</p>
        <h1>O movimento<br />começa<br /><em>com você</em></h1>
        <p>
          {{
            s.about ||
              'Motos, patinetes e bikes elétricas com ficha completa, comparador e atendimento direto.'
          }}
        </p>
        <div class="buttons">
          <a class="btn primary" routerLink="/veiculos">Ver catálogo</a>
          <a class="btn ghost" routerLink="/comparar">Comparar</a>
        </div>
      </div>
      <sf-image
        [src]="context.theme().bannerUrl || hero?.cover?.url"
        [alt]="hero?.name ?? s.name"
        ratio="1 / 1"
        [eager]="true"
      />
      <div class="perks">
        <div class="perk">
          <strong>Compare até 4</strong>Ficha técnica lado a lado.
        </div>
        <div class="perk">
          <strong>Precisa de CNH?</strong>Enquadramento CONTRAN 996 em cada
          modelo.
        </div>
        <div class="perk">
          <strong>Atendimento direto</strong>Fale com a loja pelo WhatsApp.
        </div>
      </div>
    </section>

    <section>
      <div class="finder">
        <form method="get" action="/veiculos" (submit)="search($event)">
          <span aria-hidden="true">⌕</span>
          <input
            name="search"
            type="search"
            placeholder="Busque por modelo ou marca"
            aria-label="Buscar veículos"
          />
        </form>
        <nav class="pills" aria-label="Categorias">
          <a class="on" routerLink="/veiculos">Todos</a>
          @for (c of catalog.categories(); track c.category) {
            <a
              routerLink="/veiculos"
              [queryParams]="{ category: c.category }"
              >{{ c.label }}</a
            >
          }
          <a routerLink="/veiculos" [queryParams]="{ license: 'none' }"
            >Sem CNH</a
          >
        </nav>
      </div>
    </section>

    <section>
      <h2>Populares</h2>
      @if (popular().length) {
        <div class="row">
          @for (p of popular(); track p.slug) {
            <article class="pop">
              <a [routerLink]="['/veiculos', p.slug]">
                <sf-image [src]="p.cover?.url" [alt]="p.name" />
                <span class="name">{{ p.name }}</span>
                <span class="sub"
                  >{{ categories[p.category] }}
                  @if (p.rangeKm) {
                    · {{ p.rangeKm }} km
                  }
                </span>
                <span class="price">{{ price(p.price) }}</span>
              </a>
              <sf-compare-toggle
                [item]="{
                  slug: p.slug,
                  name: p.name,
                  coverUrl: p.cover?.url ?? null,
                }"
              />
            </article>
          }
        </div>
      } @else if (catalog.loaded()) {
        <p>Em breve novos veículos por aqui.</p>
      }
    </section>

    @if (catalog.categories().length) {
      <section>
        <div class="cats">
          @for (c of catalog.categories().slice(0, 3); track c.category) {
            <a
              class="cat"
              routerLink="/veiculos"
              [queryParams]="{ category: c.category }"
            >
              <sf-image [src]="c.coverUrl" alt="" ratio="auto" />
              <strong>{{ c.label }}</strong>
              <span
                >{{ c.count }}
                {{ c.count === 1 ? 'modelo' : 'modelos' }} →</span
              >
            </a>
          }
        </div>
      </section>
    }

    <section>
      <div class="strip">
        <div>
          <i aria-hidden="true">⇄</i>
          <p><b>Comparador</b><span>Até 4 modelos lado a lado</span></p>
        </div>
        <div>
          <i aria-hidden="true">🪪</i>
          <p><b>Sem CNH?</b><span>Filtre pelos que dispensam</span></p>
        </div>
        <div>
          <i aria-hidden="true">⚡</i>
          <p><b>Ficha completa</b><span>Bateria, recarga e garantia</span></p>
        </div>
        <div>
          <i aria-hidden="true">💬</i>
          <p><b>WhatsApp</b><span>Atendimento direto com a loja</span></p>
        </div>
      </div>
    </section>

    <section>
      <div class="club">
        <div>
          <h2>Bora <em>testar</em>?</h2>
          <p>Agende um test ride e sinta o torque na hora.</p>
        </div>
        <div class="buttons">
          <a class="btn primary" routerLink="/contato">Agendar test ride</a>
        </div>
      </div>
    </section>

    <section>
      <h2>Perguntas frequentes</h2>
      <sf-faq />
    </section>
  `,
})
export class PulseHome {
  private readonly router = inject(Router);
  protected readonly context = inject(StoreContext);
  protected readonly catalog = inject(HomeCatalog);
  protected readonly categories = CATEGORY_LABELS;
  protected readonly price = formatPrice;
  protected readonly popular = computed(() => this.catalog.featured(10));

  /** Com JavaScript, busca sem recarregar a página. */
  protected search(event: SubmitEvent): void {
    event.preventDefault();
    const value = String(
      new FormData(event.target as HTMLFormElement).get('search') ?? '',
    ).trim();
    void this.router.navigate(['/veiculos'], {
      queryParams: { search: value || null },
    });
  }
}

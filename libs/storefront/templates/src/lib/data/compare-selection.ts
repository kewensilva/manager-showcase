import { isPlatformBrowser } from '@angular/common';
import {
  Injectable,
  PLATFORM_ID,
  afterNextRender,
  computed,
  inject,
  signal,
} from '@angular/core';
import { COMPARE_MAX } from '@manager-showcase/shared/contracts';
import { StoreContext } from './store-context';

/** O mínimo para mostrar o veículo na barra do comparador. */
export interface CompareItem {
  slug: string;
  name: string;
  coverUrl: string | null;
}

/**
 * Veículos escolhidos para comparar. Fica no navegador do visitante
 * (localStorage, por loja) só por conveniência: a comparação em si é a URL
 * /comparar?v=a,b,c, que pode ser compartilhada.
 */
@Injectable({ providedIn: 'root' })
export class CompareSelection {
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly context = inject(StoreContext);
  // Começa vazio também no navegador e carrega depois da hidratação, para o
  // HTML do SSR (que não vê o localStorage) bater com o primeiro render.
  private readonly state = signal<CompareItem[]>([]);
  /** Já houve escolha nesta página: o que está salvo não a sobrescreve. */
  private changed = false;

  readonly items = this.state.asReadonly();
  readonly count = computed(() => this.state().length);
  readonly full = computed(() => this.state().length >= COMPARE_MAX);
  readonly slugs = computed(() => this.state().map((item) => item.slug));
  /** Link da comparação atual. */
  readonly url = computed(() => `/comparar?v=${this.slugs().join(',')}`);

  constructor() {
    if (this.browser) {
      afterNextRender(() => {
        if (!this.changed) this.state.set(this.load());
      });
    }
  }

  has(slug: string): boolean {
    return this.state().some((item) => item.slug === slug);
  }

  /** Adiciona ou remove; retorna false se a lista já estiver cheia. */
  toggle(item: CompareItem): boolean {
    if (this.has(item.slug)) {
      this.remove(item.slug);
      return true;
    }
    if (this.full()) return false;
    this.save([...this.state(), item]);
    return true;
  }

  remove(slug: string): void {
    this.save(this.state().filter((item) => item.slug !== slug));
  }

  clear(): void {
    this.save([]);
  }

  /** Alinha a seleção com uma comparação aberta por link. */
  replace(items: CompareItem[]): void {
    this.save(items.slice(0, COMPARE_MAX));
  }

  private key(): string {
    return `showcase:compare:${this.context.view().tenantId}`;
  }

  private load(): CompareItem[] {
    if (!this.browser) return [];
    try {
      const parsed: unknown = JSON.parse(
        localStorage.getItem(this.key()) ?? '[]',
      );
      return Array.isArray(parsed)
        ? parsed
            .filter(
              (item): item is CompareItem =>
                typeof item?.slug === 'string' &&
                typeof item?.name === 'string',
            )
            .slice(0, COMPARE_MAX)
        : [];
    } catch {
      return [];
    }
  }

  private save(items: CompareItem[]): void {
    this.changed = true;
    this.state.set(items);
    if (!this.browser) return;
    try {
      localStorage.setItem(this.key(), JSON.stringify(items));
    } catch {
      // Armazenamento bloqueado: a seleção vale só nesta página.
    }
  }
}

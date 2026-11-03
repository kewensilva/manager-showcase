import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';

/** Navegação principal; o template estiliza por variáveis CSS. */
@Component({
  selector: 'sf-main-nav',
  imports: [RouterLink, RouterLinkActive],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    nav {
      display: flex;
      flex-wrap: wrap;
      gap: 4px 20px;
    }
    a {
      padding: 6px 0;
      color: inherit;
      font-weight: 600;
      text-decoration: none;
      border-bottom: 2px solid transparent;
    }
    a:hover,
    a.active {
      border-bottom-color: var(--nav-accent, var(--store-primary));
    }
  `,
  template: `
    <nav aria-label="Principal">
      <a
        routerLink="/"
        routerLinkActive="active"
        [routerLinkActiveOptions]="{ exact: true }"
        >Início</a
      >
      <a routerLink="/veiculos" routerLinkActive="active">Veículos</a>
      <a routerLink="/comparar" routerLinkActive="active">Comparar</a>
      <a routerLink="/contato" routerLinkActive="active">Contato</a>
    </nav>
  `,
})
export class MainNav {}

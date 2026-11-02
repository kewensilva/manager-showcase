import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Seo } from '../seo';

@Component({
  selector: 'sf-not-found-page',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './page.scss',
  template: `
    <div class="page">
      <h1>Página não encontrada</h1>
      <p class="notice">
        O endereço que você acessou não existe nesta loja.
        <a routerLink="/veiculos">Ver veículos</a>
      </p>
    </div>
  `,
})
export class NotFoundPage {
  constructor() {
    const seo = inject(Seo);
    seo.notFound();
    seo.set({
      title: 'Página não encontrada',
      path: inject(Router).url,
      noindex: true,
    });
  }
}

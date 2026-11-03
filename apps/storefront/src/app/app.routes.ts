import { Route } from '@angular/router';

export const appRoutes: Route[] = [
  {
    path: '',
    pathMatch: 'full',
    loadComponent: () => import('./pages/home-page').then((m) => m.HomePage),
  },
  {
    path: 'veiculos',
    loadComponent: () =>
      import('./pages/catalog-page').then((m) => m.CatalogPage),
  },
  {
    path: 'veiculos/:slug',
    loadComponent: () =>
      import('./pages/product-page').then((m) => m.ProductPage),
  },
  {
    path: 'comparar',
    loadComponent: () =>
      import('./pages/compare-page').then((m) => m.ComparePage),
  },
  {
    path: 'contato',
    loadComponent: () =>
      import('./pages/contact-page').then((m) => m.ContactPage),
  },
  {
    path: '**',
    loadComponent: () =>
      import('./pages/not-found-page').then((m) => m.NotFoundPage),
  },
];

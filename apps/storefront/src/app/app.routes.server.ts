import { RenderMode, ServerRoute } from '@angular/ssr';

/** Toda página é renderizada por requisição: o conteúdo depende do hostname. */
export const serverRoutes: ServerRoute[] = [
  {
    path: '**',
    renderMode: RenderMode.Server,
  },
];

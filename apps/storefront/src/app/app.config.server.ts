import { ApplicationConfig, mergeApplicationConfig } from '@angular/core';
import { provideServerRendering, withRoutes } from '@angular/ssr';
import { provideStorefrontServer } from '@manager-showcase/storefront/templates';
import { appConfig } from './app.config';
import { serverRoutes } from './app.routes.server';

const serverConfig: ApplicationConfig = {
  providers: [
    provideServerRendering(withRoutes(serverRoutes)),
    // Chamadas /api/ no SSR vão direto à API interna.
    provideStorefrontServer(),
  ],
};

export const config = mergeApplicationConfig(appConfig, serverConfig);

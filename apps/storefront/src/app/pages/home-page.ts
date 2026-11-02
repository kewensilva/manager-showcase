import { NgComponentOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
} from '@angular/core';
import {
  StoreContext,
  resolveTemplate,
} from '@manager-showcase/storefront/templates';
import { Seo } from '../seo';

/** Página inicial: cada template tem a sua. */
@Component({
  selector: 'sf-home-page',
  imports: [NgComponentOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<ng-container *ngComponentOutlet="home()" />`,
})
export class HomePage {
  private readonly context = inject(StoreContext);
  protected readonly home = computed(
    () => resolveTemplate(this.context.templateId()).home,
  );

  constructor() {
    const store = this.context.store();
    inject(Seo).set({
      path: '/',
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'AutoDealer',
        name: store.name,
        url: this.context.seo().canonicalOrigin,
        ...(store.whatsappNumber
          ? { telephone: `+${store.whatsappNumber}` }
          : {}),
        ...(store.city
          ? {
              address: {
                '@type': 'PostalAddress',
                streetAddress: store.addressLine ?? undefined,
                addressLocality: store.city,
                addressRegion: store.state ?? undefined,
                postalCode: store.postalCode ?? undefined,
                addressCountry: 'BR',
              },
            }
          : {}),
      },
    });
  }
}

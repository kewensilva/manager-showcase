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

/** Raiz: renderiza o layout do template da loja (que contém o router-outlet). */
@Component({
  selector: 'sf-root',
  imports: [NgComponentOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<ng-container *ngComponentOutlet="layout()" />`,
})
export class App {
  private readonly context = inject(StoreContext);
  protected readonly layout = computed(
    () => resolveTemplate(this.context.templateId()).layout,
  );
}

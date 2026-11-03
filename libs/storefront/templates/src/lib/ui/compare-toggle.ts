import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { COMPARE_MAX } from '@manager-showcase/shared/contracts';
import { type CompareItem, CompareSelection } from '../data/compare-selection';

/** Botão "Comparar" de um veículo (cards e página do veículo). */
@Component({
  selector: 'sf-compare-toggle',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host {
      display: inline-grid;
      gap: 4px;
    }
    button {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      min-height: 36px;
      padding: 0 14px;
      border: 1px solid var(--card-border, #d1d5db);
      border-radius: var(--button-radius, 999px);
      background: transparent;
      color: inherit;
      font: inherit;
      font-size: 14px;
      font-weight: 600;
      cursor: pointer;
    }
    button[aria-pressed='true'] {
      border-color: var(--store-primary);
      background: var(--store-primary);
      color: var(--store-on-primary, #fff);
    }
    .box {
      display: inline-grid;
      place-items: center;
      width: 16px;
      height: 16px;
      border: 2px solid currentColor;
      border-radius: 4px;
      font-size: 11px;
      line-height: 1;
    }
    small {
      font-size: 12px;
      opacity: 0.8;
    }
  `,
  template: `
    <button type="button" [attr.aria-pressed]="selected()" (click)="toggle()">
      <span class="box" aria-hidden="true">{{ selected() ? '✓' : '' }}</span>
      {{ selected() ? 'Comparando' : 'Comparar' }}
    </button>
    @if (warning()) {
      <small role="status">Compare até {{ max }} veículos por vez.</small>
    }
  `,
})
export class CompareToggle {
  readonly item = input.required<CompareItem>();

  private readonly selection = inject(CompareSelection);
  protected readonly max = COMPARE_MAX;
  protected readonly warning = signal(false);
  protected readonly selected = computed(() =>
    this.selection.slugs().includes(this.item().slug),
  );

  protected toggle(): void {
    this.warning.set(!this.selection.toggle(this.item()));
  }
}

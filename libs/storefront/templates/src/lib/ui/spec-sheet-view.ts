import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';
import type { ProductSpecView } from '@manager-showcase/shared/contracts';
import {
  SPEC_FIELDS,
  SPEC_GROUPS,
  formatSpecValue,
} from '@manager-showcase/shared/vehicle';
import { specValuesFromView } from '../data/specs';

/** Ficha técnica completa da página do veículo, por grupo. */
@Component({
  selector: 'sf-spec-sheet',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(320px, 100%), 1fr));
      gap: 16px;
    }
    section {
      padding: 18px 20px;
      border: 1px solid var(--card-border, #e5e7eb);
      border-radius: var(--card-radius, 12px);
      background: var(--card-bg, #fff);
    }
    h3 {
      margin: 0 0 10px;
      font-size: 16px;
    }
    dl {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto;
      margin: 0;
    }
    dt,
    dd {
      padding: 8px 0;
      border-top: 1px solid var(--card-border, #e5e7eb);
    }
    dt {
      opacity: 0.75;
    }
    dd {
      margin: 0;
      font-weight: 600;
      text-align: right;
    }
  `,
  template: `
    @for (g of groups(); track g.key) {
      <section>
        <h3>{{ g.label }}</h3>
        <dl>
          @for (row of g.rows; track row.label) {
            <dt>{{ row.label }}</dt>
            <dd>{{ row.value }}</dd>
          }
        </dl>
      </section>
    }
    @if (spec()?.extra?.length) {
      <section>
        <h3>Mais informações</h3>
        <dl>
          @for (item of spec()?.extra; track item.label) {
            <dt>{{ item.label }}</dt>
            <dd>{{ item.value }}</dd>
          }
        </dl>
      </section>
    }
  `,
})
export class SpecSheetView {
  readonly spec = input<ProductSpecView | null>(null);

  protected readonly groups = computed(() => {
    const values = specValuesFromView(this.spec());
    return SPEC_GROUPS.map((group) => ({
      ...group,
      rows: SPEC_FIELDS.filter(
        (f) => f.group === group.key && values[f.key] !== undefined,
      ).map((f) => ({
        label: f.label,
        value: formatSpecValue(f, values[f.key]),
      })),
    })).filter((group) => group.rows.length);
  });
}

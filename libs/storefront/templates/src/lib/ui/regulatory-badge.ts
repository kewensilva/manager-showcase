import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { RegulatoryClass } from '@manager-showcase/shared/contracts';
import { REGULATORY_INFO } from '@manager-showcase/shared/vehicle';

/** Selo "Sem CNH" / "Exige CNH A" a partir do enquadramento. */
@Component({
  selector: 'sf-regulatory-badge',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[attr.title]': 'title()' },
  styles: `
    span {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 3px 10px;
      border-radius: 999px;
      font-size: 12px;
      font-weight: 700;
      white-space: nowrap;
    }
    .free {
      background: color-mix(in srgb, #16a34a 16%, transparent);
      color: var(--badge-free, #15803d);
    }
    .license {
      background: color-mix(in srgb, #64748b 18%, transparent);
    }
  `,
  template: `
    @if (value(); as v) {
      <span
        [class.free]="!info[v].needsLicense"
        [class.license]="info[v].needsLicense"
      >
        {{ info[v].needsLicense ? '🪪' : '✓' }} {{ info[v].badge }}
      </span>
    }
  `,
})
export class RegulatoryBadge {
  readonly value = input<RegulatoryClass | null>(null);
  protected readonly info = REGULATORY_INFO;
  protected title(): string | null {
    const v = this.value();
    return v
      ? `${REGULATORY_INFO[v].label} (Resolução CONTRAN 996/2023)`
      : null;
  }
}

import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';
import type { RegulatoryClass } from '@manager-showcase/shared/contracts';
import {
  REGULATORY_DISCLAIMER,
  REGULATORY_INFO,
} from '@manager-showcase/shared/vehicle';

/** "Preciso de CNH?": enquadramento na Res. 996 e o que ele exige. */
@Component({
  selector: 'sf-regulatory-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    section {
      padding: 20px;
      border: 1px solid var(--card-border, #e5e7eb);
      border-radius: var(--card-radius, 12px);
      background: var(--card-bg, #fff);
    }
    .kicker {
      margin: 0;
      font-size: 12px;
      font-weight: 700;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      opacity: 0.7;
    }
    h2 {
      margin: 4px 0 6px;
      font-size: 22px;
    }
    .badge {
      color: var(--store-primary);
    }
    dl {
      display: grid;
      gap: 14px;
      margin: 18px 0 0;
    }
    dt {
      font-weight: 700;
    }
    dd {
      margin: 2px 0 0;
    }
    cite {
      display: block;
      font-size: 12px;
      font-style: normal;
      opacity: 0.6;
    }
    .disclaimer {
      margin: 16px 0 0;
      font-size: 12px;
      opacity: 0.65;
    }
  `,
  template: `
    @if (info(); as i) {
      <section aria-labelledby="regulatory-title">
        <p class="kicker">Preciso de habilitação?</p>
        <h2 id="regulatory-title">
          {{ i.label }} · <span class="badge">{{ i.badge }}</span>
        </h2>
        <p>{{ i.summary }}</p>
        <dl>
          @for (r of i.requirements; track r.label) {
            <div>
              <dt>{{ r.label }}</dt>
              <dd>
                {{ r.value }}
                <cite>{{ r.source }}</cite>
              </dd>
            </div>
          }
        </dl>
        <p class="disclaimer">{{ disclaimer }}</p>
      </section>
    }
  `,
})
export class RegulatoryPanel {
  readonly value = input<RegulatoryClass | null>(null);
  protected readonly disclaimer = REGULATORY_DISCLAIMER;
  protected readonly info = computed(() => {
    const v = this.value();
    return v ? REGULATORY_INFO[v] : null;
  });
}

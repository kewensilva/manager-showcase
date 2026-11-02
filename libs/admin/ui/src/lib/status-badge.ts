import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';
import { StatusKind, statusLabel } from './labels';

@Component({
  selector: 'ui-status',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span class="status" [class]="'status ' + info().tone">{{
    info().label
  }}</span>`,
})
export class StatusBadge {
  readonly kind = input.required<StatusKind>();
  readonly value = input<string | null | undefined>();
  protected readonly info = computed(() =>
    statusLabel(this.kind(), this.value()),
  );
}

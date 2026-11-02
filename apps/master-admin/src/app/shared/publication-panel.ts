import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  inject,
  input,
  output,
  resource,
  signal,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { Notify, StatusBadge } from '@manager-showcase/admin/ui';
import { AdminApi } from '../core/admin-api';

/** Checklist e publicação/despublicação da vitrine (passos 7–8 da seção 13). */
@Component({
  selector: 'ma-publication-panel',
  imports: [DatePipe, MatButtonModule, MatIconModule, StatusBadge],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .head {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      margin-bottom: 12px;
    }
    ul {
      display: grid;
      gap: 6px;
      margin: 0;
      padding: 0;
      list-style: none;
    }
    li {
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .ok {
      color: #1a7f37;
    }
    .missing {
      color: var(--mat-sys-error);
    }
    .optional {
      color: var(--mat-sys-on-surface-variant);
    }
    mat-icon {
      font-size: 20px;
      width: 20px;
      height: 20px;
    }
  `,
  template: `
    @if (publication.value(); as p) {
      <div class="head">
        <span>
          <ui-status kind="storefront" [value]="p.status" />
          @if (p.publishedAt && p.status === 'PUBLISHED') {
            <span class="muted">
              desde {{ p.publishedAt | date: 'dd/MM/yyyy HH:mm' }}</span
            >
          }
        </span>
        <span class="actions">
          @if (p.status === 'PUBLISHED') {
            <button
              mat-stroked-button
              type="button"
              [disabled]="busy()"
              (click)="unpublish()"
            >
              Despublicar
            </button>
          } @else {
            <button
              mat-flat-button
              type="button"
              [disabled]="busy() || !p.ready"
              (click)="publish()"
            >
              Publicar vitrine
            </button>
          }
        </span>
      </div>
      <ul>
        @for (item of p.items; track item.key) {
          <li [class]="item.ok ? 'ok' : item.required ? 'missing' : 'optional'">
            <mat-icon fontSet="material-symbols-outlined" aria-hidden="true">
              {{
                item.ok
                  ? 'check_circle'
                  : item.required
                    ? 'cancel'
                    : 'radio_button_unchecked'
              }}
            </mat-icon>
            <span
              >{{ item.label }}{{ item.required ? '' : ' (recomendado)' }}</span
            >
          </li>
        }
      </ul>
    } @else {
      <p class="muted">Carregando…</p>
    }
  `,
})
export class PublicationPanel {
  private readonly api = inject(AdminApi);
  private readonly notify = inject(Notify);

  readonly tenantId = input.required<string>();
  /** Muda quando algo que afeta o checklist foi salvo (força recarregar). */
  readonly version = input(0);
  readonly changed = output<void>();

  protected readonly busy = signal(false);
  protected readonly publication = resource({
    params: () => ({ id: this.tenantId(), version: this.version() }),
    loader: ({ params }) => this.api.publication(params.id),
  });

  private async run(
    action: () => Promise<unknown>,
    success: string,
  ): Promise<void> {
    this.busy.set(true);
    try {
      await action();
      this.notify.success(success);
      this.changed.emit();
    } catch (error) {
      this.notify.error(error);
    } finally {
      this.busy.set(false);
      this.publication.reload();
    }
  }

  protected publish(): Promise<void> {
    return this.run(
      () => this.api.publish(this.tenantId()),
      'Vitrine publicada',
    );
  }

  protected async unpublish(): Promise<void> {
    if (!confirm('Despublicar a vitrine? Ela sai do ar em todos os domínios.'))
      return;
    await this.run(
      () => this.api.unpublish(this.tenantId()),
      'Vitrine despublicada',
    );
  }
}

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
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { Notify, StatusBadge } from '@manager-showcase/admin/ui';
import { AdminApi, ManagedDomain } from '../core/admin-api';

/**
 * Domínios da loja: subdomínio da plataforma e domínios próprios, com as
 * instruções de DNS, verificação, escolha do principal e remoção.
 */
@Component({
  selector: 'ma-domains-panel',
  imports: [
    DatePipe,
    FormsModule,
    MatButtonModule,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
    StatusBadge,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .to {
      width: 16px;
      height: 16px;
      margin: 0 4px;
      font-size: 16px;
      vertical-align: middle;
      color: var(--sa-text-soft);
    }
    .add {
      display: flex;
      flex-wrap: wrap;
      align-items: flex-start;
      gap: 12px;
      margin-bottom: 8px;
    }
    .add mat-form-field {
      flex: 1 1 260px;
    }
    .add button {
      height: 56px;
    }
    .domain {
      display: grid;
      gap: 8px;
      min-width: 0;
      padding: 14px 0;
      border-bottom: 1px solid var(--mat-sys-outline-variant);
    }
    .domain:last-child {
      border-bottom: 0;
    }
    .head {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }
    .name {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px;
      min-width: 0;
    }
    .name strong {
      overflow-wrap: anywhere;
    }
    .dns {
      display: grid;
      gap: 6px;
      padding: 12px;
      border-radius: 8px;
      background: var(--mat-sys-surface-container);
      font: var(--mat-sys-body-small);
    }
    .record {
      display: grid;
      grid-template-columns: 56px minmax(0, 1fr);
      gap: 2px 8px;
    }
    code {
      word-break: break-all;
      font-size: 12px;
    }
    .reason {
      color: var(--mat-sys-error);
      font: var(--mat-sys-body-small);
    }
  `,
  template: `
    <form class="add" (ngSubmit)="add()">
      <mat-form-field>
        <mat-label>Domínio próprio</mat-label>
        <input
          matInput
          name="hostname"
          [(ngModel)]="hostname"
          placeholder="www.minhaloja.com.br"
        />
      </mat-form-field>
      <button
        mat-flat-button
        type="submit"
        [disabled]="busy() || !hostname.trim()"
      >
        Adicionar
      </button>
    </form>

    @for (d of domains.value() ?? []; track d.id) {
      <div class="domain">
        <div class="head">
          <span class="name">
            <strong>{{ d.hostname }}</strong>
            <span class="muted">{{
              d.type === 'SUBDOMAIN'
                ? 'Subdomínio da plataforma'
                : 'Domínio próprio'
            }}</span>
            @if (d.isPrimary) {
              <span class="status ok">Principal</span>
            }
            <ui-status kind="domain" [value]="d.status" />
          </span>
          <span class="actions">
            @if (d.type === 'CUSTOM' && d.status !== 'ACTIVE') {
              <button
                mat-stroked-button
                type="button"
                [disabled]="busy()"
                (click)="verify(d)"
              >
                Verificar agora
              </button>
            }
            @if (d.status === 'ACTIVE' && !d.isPrimary) {
              <button
                mat-stroked-button
                type="button"
                [disabled]="busy()"
                (click)="makePrimary(d)"
              >
                Tornar principal
              </button>
            }
            @if (d.type === 'CUSTOM' && !d.isPrimary) {
              <button
                mat-button
                type="button"
                [disabled]="busy()"
                (click)="remove(d)"
              >
                Remover
              </button>
            }
          </span>
        </div>
        @if (d.failureReason && d.status !== 'ACTIVE') {
          <span class="reason"
            >{{ d.failureReason
            }}{{
              d.lastCheckedAt
                ? ' · ' + (d.lastCheckedAt | date: 'dd/MM HH:mm')
                : ''
            }}</span
          >
        }
        @if (d.dns && d.status !== 'ACTIVE') {
          <div class="dns">
            <span
              >No provedor de DNS do domínio, crie os registros abaixo. A
              verificação automática roda a cada 10 minutos.</span
            >
            <div class="record">
              <strong>TXT</strong
              ><span
                ><code>{{ d.dns.txt.name }}</code>
                <mat-icon class="to" fontSet="material-symbols-outlined"
                  >arrow_forward</mat-icon
                >
                <code>{{ d.dns.txt.value }}</code></span
              >
            </div>
            <div class="record">
              <strong>CNAME</strong
              ><span
                ><code>{{ d.dns.cname.name }}</code>
                <mat-icon class="to" fontSet="material-symbols-outlined"
                  >arrow_forward</mat-icon
                >
                <code>{{ d.dns.cname.value }}</code></span
              >
            </div>
          </div>
        }
      </div>
    }
  `,
})
export class DomainsPanel {
  private readonly api = inject(AdminApi);
  private readonly notify = inject(Notify);

  readonly tenantId = input.required<string>();
  /** Avisa a página para recarregar o checklist de publicação. */
  readonly changed = output<void>();

  protected hostname = '';
  protected readonly busy = signal(false);
  protected readonly domains = resource({
    params: () => this.tenantId(),
    loader: ({ params }) => this.api.domains(params),
  });

  private async run(
    action: () => Promise<unknown>,
    success?: string,
  ): Promise<boolean> {
    this.busy.set(true);
    try {
      await action();
      if (success) this.notify.success(success);
      return true;
    } catch (error) {
      this.notify.error(error);
      return false;
    } finally {
      this.busy.set(false);
      this.domains.reload();
      this.changed.emit();
    }
  }

  protected async add(): Promise<void> {
    const hostname = this.hostname.trim();
    if (
      await this.run(
        () => this.api.addDomain(this.tenantId(), hostname),
        'Domínio cadastrado. Configure o DNS.',
      )
    ) {
      this.hostname = '';
    }
  }

  protected async verify(domain: ManagedDomain): Promise<void> {
    this.busy.set(true);
    try {
      const result = await this.api.verifyDomain(this.tenantId(), domain.id);
      if (result.status === 'ACTIVE')
        this.notify.success(`${domain.hostname} verificado`);
      else
        this.notify.error(null, result.failureReason ?? 'Verificação falhou');
    } catch (error) {
      this.notify.error(error);
    } finally {
      this.busy.set(false);
      this.domains.reload();
      this.changed.emit();
    }
  }

  protected makePrimary(domain: ManagedDomain): Promise<boolean> {
    return this.run(
      () => this.api.setPrimaryDomain(this.tenantId(), domain.id),
      `${domain.hostname} agora é o domínio principal`,
    );
  }

  protected async remove(domain: ManagedDomain): Promise<void> {
    if (
      !confirm(
        `Remover ${domain.hostname}? A vitrine deixa de responder nesse endereço.`,
      )
    )
      return;
    await this.run(
      () => this.api.removeDomain(this.tenantId(), domain.id),
      'Domínio removido',
    );
  }
}

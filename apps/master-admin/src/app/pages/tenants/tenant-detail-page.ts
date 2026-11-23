import { CurrencyPipe, DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  resource,
  signal,
  untracked,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatTabsModule } from '@angular/material/tabs';
import { RouterLink } from '@angular/router';
import { errorMessage } from '@manager-showcase/admin/auth';
import type {
  MembershipRole,
  TenantStatus,
} from '@manager-showcase/shared/contracts';
import { AdminApi } from '../../core/admin-api';
import {
  InviteForm,
  Notify,
  ROLE_LABELS,
  SettingsForm,
  StatusBadge,
  StoreSettings,
  auditLabel,
} from '@manager-showcase/admin/ui';
import { TemplateForm } from '../../shared/template-form';
import { ThemeForm } from '../../shared/theme-form';
import { DomainsPanel } from '../../shared/domains-panel';
import { PublicationPanel } from '../../shared/publication-panel';

const STATUS_ACTIONS: Record<
  TenantStatus,
  { to: TenantStatus; label: string; confirm?: string }[]
> = {
  PENDING: [
    { to: 'ACTIVE', label: 'Ativar loja' },
    {
      to: 'CANCELED',
      label: 'Cancelar',
      confirm: 'Cancelar a loja? Essa ação é definitiva.',
    },
  ],
  ACTIVE: [
    {
      to: 'SUSPENDED',
      label: 'Suspender',
      confirm: 'Suspender a loja? A vitrine sai do ar.',
    },
    {
      to: 'CANCELED',
      label: 'Cancelar',
      confirm: 'Cancelar a loja? Essa ação é definitiva.',
    },
  ],
  SUSPENDED: [
    { to: 'ACTIVE', label: 'Reativar' },
    {
      to: 'CANCELED',
      label: 'Cancelar',
      confirm: 'Cancelar a loja? Essa ação é definitiva.',
    },
  ],
  CANCELED: [],
};

@Component({
  selector: 'ma-tenant-detail-page',
  imports: [
    DatePipe,
    CurrencyPipe,
    FormsModule,
    RouterLink,
    MatTabsModule,
    MatButtonModule,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    StatusBadge,
    TemplateForm,
    ThemeForm,
    SettingsForm,
    InviteForm,
    DomainsPanel,
    PublicationPanel,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .title {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 12px;
    }
    .back {
      justify-self: start;
      margin-bottom: -12px;
    }
    .tab {
      display: grid;
      gap: 16px;
      padding: 20px 0;
    }
    dl {
      display: grid;
      grid-template-columns: max-content 1fr;
      gap: 8px 16px;
      margin: 0;
    }
    dt {
      color: var(--mat-sys-on-surface-variant);
    }
    dd {
      margin: 0;
      word-break: break-word;
    }
    .row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 10px 0;
      border-bottom: 1px solid var(--mat-sys-outline-variant);
    }
    .row:last-child {
      border-bottom: 0;
    }
    code {
      font-size: 12px;
    }
  `,
  template: `
    <section class="page">
      <a mat-button class="back" routerLink="/lojas"
        ><mat-icon fontSet="material-symbols-outlined">arrow_back</mat-icon
        >Lojas</a
      >

      @if (tenant.error()) {
        <p class="panel">{{ message(tenant.error()) }}</p>
      } @else if (tenant.value(); as t) {
        <header class="page-header">
          <div class="title">
            <h1>{{ t.name }}</h1>
            <ui-status kind="tenant" [value]="t.status" />
            <ui-status kind="storefront" [value]="t.storefront?.status" />
          </div>
          <div class="actions">
            @for (action of actions(); track action.to) {
              @if (action.to === 'ACTIVE') {
                <button
                  mat-flat-button
                  type="button"
                  [disabled]="busy()"
                  (click)="changeStatus(action.to)"
                >
                  {{ action.label }}
                </button>
              } @else {
                <button
                  mat-stroked-button
                  type="button"
                  [disabled]="busy()"
                  (click)="changeStatus(action.to, action.confirm)"
                >
                  {{ action.label }}
                </button>
              }
            }
          </div>
        </header>

        <mat-tab-group mat-stretch-tabs="false" animationDuration="0">
          <mat-tab label="Visão geral">
            <div class="tab">
              <div class="panel">
                <h2>Dados cadastrais</h2>
                <div class="form-grid">
                  <mat-form-field>
                    <mat-label>Nome</mat-label>
                    <input matInput [(ngModel)]="edit.name" />
                  </mat-form-field>
                  <mat-form-field>
                    <mat-label>Razão social</mat-label>
                    <input matInput [(ngModel)]="edit.legalName" />
                  </mat-form-field>
                  <mat-form-field>
                    <mat-label>CNPJ ou CPF</mat-label>
                    <input
                      matInput
                      [(ngModel)]="edit.document"
                      inputmode="numeric"
                    />
                  </mat-form-field>
                </div>
                <div class="actions">
                  <button
                    mat-flat-button
                    type="button"
                    [disabled]="busy()"
                    (click)="saveData()"
                  >
                    Salvar
                  </button>
                </div>
              </div>

              <div class="panel">
                <h2>Resumo</h2>
                <dl>
                  <dt>Slug</dt>
                  <dd>{{ t.slug }}</dd>
                  <dt>Criada em</dt>
                  <dd>{{ t.createdAt | date: 'dd/MM/yyyy' }}</dd>
                  <dt>Template</dt>
                  <dd>
                    {{
                      t.storefront?.templateVersion
                        ? t.storefront!.templateVersion!.template.name +
                          ' v' +
                          t.storefront!.templateVersion!.version
                        : 'Não definido'
                    }}
                  </dd>
                  <dt>Produtos</dt>
                  <dd>{{ t.counts.products }}</dd>
                  <dt>Leads</dt>
                  <dd>{{ t.counts.leads }}</dd>
                  <dt>Membros</dt>
                  <dd>{{ t.counts.memberships }}</dd>
                </dl>
              </div>

              <div class="panel">
                <h2>Publicação da vitrine</h2>
                <ma-publication-panel
                  [tenantId]="t.id"
                  [version]="checklistVersion()"
                  (changed)="tenant.reload()"
                />
              </div>

              <div class="panel">
                <h2>Domínios</h2>
                <ma-domains-panel
                  [tenantId]="t.id"
                  (changed)="refreshChecklist()"
                />
              </div>
            </div>
          </mat-tab>

          <mat-tab label="Vitrine">
            <div class="tab">
              <div class="panel">
                <h2>Template</h2>
                <ma-template-form
                  [tenantId]="t.id"
                  [currentVersionId]="t.storefront?.templateVersionId ?? null"
                  [initialSeoTitle]="t.storefront?.seoTitle ?? null"
                  [initialSeoDescription]="t.storefront?.seoDescription ?? null"
                  (saved)="tenant.reload()"
                />
              </div>
              <div class="panel">
                <h2>Identidade visual</h2>
                <ma-theme-form
                  [tenantId]="t.id"
                  [theme]="t.theme"
                  (saved)="tenant.reload()"
                />
              </div>
            </div>
          </mat-tab>

          <mat-tab label="Comercial">
            <div class="tab">
              <div class="panel">
                <ui-settings-form
                  [save]="saveSettings"
                  [settings]="t.settings"
                  (saved)="tenant.reload()"
                />
              </div>
            </div>
          </mat-tab>

          <mat-tab label="Assinatura">
            <div class="tab">
              <div class="panel">
                <h2>Assinatura atual</h2>
                @if (t.subscription; as s) {
                  <dl>
                    <dt>Plano</dt>
                    <dd>
                      {{ s.plan.name }} ·
                      {{ +s.plan.priceMonthly | currency: 'BRL' }}/mês
                    </dd>
                    <dt>Status</dt>
                    <dd>
                      <ui-status kind="subscription" [value]="s.status" />
                    </dd>
                    <dt>Início</dt>
                    <dd>{{ s.startsAt | date: 'dd/MM/yyyy' }}</dd>
                    <dt>Fim</dt>
                    <dd>
                      {{ s.endsAt ? (s.endsAt | date: 'dd/MM/yyyy') : '—' }}
                    </dd>
                  </dl>
                } @else {
                  <p class="muted">Sem assinatura vigente.</p>
                }
              </div>
              <div class="panel">
                <h2>Alterar assinatura</h2>
                <div class="form-grid">
                  <mat-form-field>
                    <mat-label>Plano</mat-label>
                    <mat-select [(ngModel)]="subscription.planId">
                      @for (p of plans.value() ?? []; track p.id) {
                        <mat-option [value]="p.id"
                          >{{ p.name }} ·
                          {{ +p.priceMonthly | currency: 'BRL' }}</mat-option
                        >
                      }
                    </mat-select>
                  </mat-form-field>
                  <mat-form-field>
                    <mat-label>Situação</mat-label>
                    <mat-select [(ngModel)]="subscription.status">
                      <mat-option value="TRIAL">Teste</mat-option>
                      <mat-option value="ACTIVE">Ativa</mat-option>
                    </mat-select>
                  </mat-form-field>
                  <mat-form-field>
                    <mat-label>Observações</mat-label>
                    <input matInput [(ngModel)]="subscription.notes" />
                  </mat-form-field>
                </div>
                <div class="actions">
                  <button
                    mat-flat-button
                    type="button"
                    [disabled]="busy() || !subscription.planId"
                    (click)="saveSubscription()"
                  >
                    Salvar assinatura
                  </button>
                </div>
              </div>
            </div>
          </mat-tab>

          <mat-tab label="Equipe">
            <div class="tab">
              <div class="panel">
                <h2>Convidar</h2>
                <ui-invite-form
                  [send]="sendInvite"
                  (invited)="members.reload()"
                />
              </div>
              <div class="panel">
                <h2>Membros</h2>
                @for (
                  m of members.value()?.memberships ?? [];
                  track m.user.id
                ) {
                  <div class="row">
                    <span>
                      <strong>{{ m.user.name }}</strong>
                      <span class="muted">
                        · {{ m.user.email }} · {{ roles[m.role] }}</span
                      >
                    </span>
                    <button
                      mat-button
                      type="button"
                      (click)="removeMember(m.user.id, m.user.name)"
                    >
                      Remover
                    </button>
                  </div>
                } @empty {
                  <p class="muted">Nenhum membro.</p>
                }
              </div>
              @if (members.value()?.invites?.length) {
                <div class="panel">
                  <h2>Convites pendentes</h2>
                  @for (i of members.value()!.invites; track i.id) {
                    <div class="row">
                      <span>
                        {{ i.email }}
                        <span class="muted">
                          · {{ roles[i.role] }} · expira
                          {{ i.expiresAt | date: 'dd/MM HH:mm' }}</span
                        >
                      </span>
                      <button
                        mat-button
                        type="button"
                        (click)="revokeInvite(i.id)"
                      >
                        Revogar
                      </button>
                    </div>
                  }
                </div>
              }
            </div>
          </mat-tab>

          <mat-tab label="Atividade">
            <div class="tab">
              <div class="panel">
                @for (entry of audit.value()?.items ?? []; track entry.id) {
                  <div class="row">
                    <span
                      >{{ label(entry.action) }}
                      <span class="muted"
                        >· {{ entry.actor?.name ?? 'Sistema' }}</span
                      ></span
                    >
                    <span class="muted">{{
                      entry.createdAt | date: 'dd/MM/yyyy HH:mm'
                    }}</span>
                  </div>
                } @empty {
                  <p class="muted">Sem atividade registrada.</p>
                }
              </div>
            </div>
          </mat-tab>
        </mat-tab-group>
      } @else {
        <p class="muted">Carregando…</p>
      }
    </section>
  `,
})
export class TenantDetailPage {
  private readonly api = inject(AdminApi);
  private readonly notify = inject(Notify);

  /** Parâmetro de rota :id. */
  readonly id = input.required<string>();

  protected readonly roles = ROLE_LABELS;
  protected readonly label = auditLabel;
  protected readonly busy = signal(false);
  protected edit = { name: '', legalName: '', document: '' };
  protected subscription = {
    planId: '',
    status: 'ACTIVE' as 'TRIAL' | 'ACTIVE',
    notes: '',
  };

  protected readonly tenant = resource({
    params: () => this.id(),
    loader: ({ params }) => this.api.tenant(params),
  });
  protected readonly members = resource({
    params: () => this.id(),
    loader: ({ params }) => this.api.members(params),
  });
  protected readonly audit = resource({
    params: () => ({ id: this.id(), version: this.tenant.value()?.status }),
    loader: ({ params }) =>
      this.api.auditLogs({ tenantId: params.id, page: 1, pageSize: 30 }),
  });
  protected readonly plans = resource({ loader: () => this.api.plans() });

  protected readonly actions = computed(() => {
    const status = this.tenant.value()?.status;
    return status ? STATUS_ACTIONS[status] : [];
  });

  constructor() {
    // Preenche os formulários simples sempre que a loja é (re)carregada.
    effect(() => {
      const t = this.tenant.value();
      if (!t) return;
      // Qualquer alteração salva na loja pode mudar o checklist.
      untracked(() => this.refreshChecklist());
      this.edit = {
        name: t.name,
        legalName: t.legalName ?? '',
        document: t.document ?? '',
      };
      this.subscription = {
        planId: t.subscription?.plan.id ?? '',
        status: t.subscription?.status === 'TRIAL' ? 'TRIAL' : 'ACTIVE',
        notes: t.subscription?.notes ?? '',
      };
    });
  }

  /** Força o checklist de publicação a recarregar. */
  protected readonly checklistVersion = signal(0);
  protected refreshChecklist(): void {
    this.checklistVersion.update((v) => v + 1);
  }

  protected readonly saveSettings = (body: Partial<StoreSettings>) =>
    this.api.updateSettings(this.id(), body);
  protected readonly sendInvite = (email: string, role: MembershipRole) =>
    this.api.inviteMember(this.id(), email, role);

  protected message(error: unknown): string {
    return errorMessage(error);
  }

  private async run(
    action: () => Promise<unknown>,
    success: string,
  ): Promise<boolean> {
    this.busy.set(true);
    try {
      await action();
      this.notify.success(success);
      return true;
    } catch (error) {
      this.notify.error(error);
      return false;
    } finally {
      this.busy.set(false);
    }
  }

  protected async changeStatus(
    status: TenantStatus,
    confirmMessage?: string,
  ): Promise<void> {
    if (confirmMessage && !confirm(confirmMessage)) return;
    if (
      await this.run(
        () => this.api.updateTenantStatus(this.id(), status),
        'Status atualizado',
      )
    ) {
      this.tenant.reload();
    }
  }

  protected async saveData(): Promise<void> {
    const { name, legalName, document } = this.edit;
    const ok = await this.run(
      () =>
        this.api.updateTenant(this.id(), {
          name,
          legalName: legalName || undefined,
          document: document || undefined,
        }),
      'Dados salvos',
    );
    if (ok) this.tenant.reload();
  }

  protected async saveSubscription(): Promise<void> {
    const { planId, status, notes } = this.subscription;
    const ok = await this.run(
      () =>
        this.api.updateSubscription(this.id(), {
          planId,
          status,
          notes: notes || undefined,
        }),
      'Assinatura atualizada',
    );
    if (ok) this.tenant.reload();
  }

  protected async removeMember(userId: string, name: string): Promise<void> {
    if (!confirm(`Remover ${name} da equipe?`)) return;
    if (
      await this.run(
        () => this.api.removeMember(this.id(), userId),
        'Membro removido',
      )
    ) {
      this.members.reload();
    }
  }

  protected async revokeInvite(inviteId: string): Promise<void> {
    if (
      await this.run(
        () => this.api.revokeInvite(this.id(), inviteId),
        'Convite revogado',
      )
    ) {
      this.members.reload();
    }
  }
}

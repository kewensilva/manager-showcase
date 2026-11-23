import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  inject,
  input,
  linkedSignal,
  resource,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatChipsModule } from '@angular/material/chips';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatSelectModule } from '@angular/material/select';
import { RouterLink } from '@angular/router';
import { AuthStore, errorMessage } from '@manager-showcase/admin/auth';
import { Notify, STATUS_LABELS } from '@manager-showcase/admin/ui';
import {
  type LeadSource,
  LeadStatus,
} from '@manager-showcase/shared/contracts';
import { Lead, StoreApi } from '../../core/store-api';

function whatsappLink(lead: Lead): string | null {
  if (!lead.phone) return null;
  const number = lead.phone.length <= 11 ? `55${lead.phone}` : lead.phone;
  const text = `Olá, ${lead.name.split(' ')[0]}! Aqui é da loja, sobre o seu contato${lead.product ? ` pelo ${lead.product.name}` : ''}.`;
  return `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
}

@Component({
  selector: 'sa-leads-page',
  imports: [
    RouterLink,
    DatePipe,
    FormsModule,
    MatButtonModule,
    MatChipsModule,
    MatFormFieldModule,
    MatInputModule,
    MatPaginatorModule,
    MatSelectModule,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .filters {
      display: grid;
      gap: 12px;
    }
    .list {
      display: grid;
      gap: 12px;
    }
    article {
      display: grid;
      gap: 8px;
      padding: 16px;
      border: 1px solid var(--mat-sys-outline-variant);
      border-radius: var(--sa-radius);
    }
    .top {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }
    .top h2 {
      margin: 0;
      font: var(--mat-sys-title-medium);
    }
    .meta {
      display: flex;
      flex-wrap: wrap;
      gap: 4px 12px;
      color: var(--mat-sys-on-surface-variant);
      font: var(--mat-sys-body-small);
    }
    .message {
      margin: 0;
      white-space: pre-line;
    }
    .quote {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto;
      gap: 4px 16px;
      margin: 0;
      padding: 12px 14px;
      border-radius: var(--sa-radius);
      background: var(--sa-accent-soft);
    }
    .quote dd {
      margin: 0;
      text-align: right;
      font-variant-numeric: tabular-nums;
    }
    .quote i {
      display: inline-block;
      width: 12px;
      height: 12px;
      border-radius: 50%;
      vertical-align: -1px;
      box-shadow: inset 0 0 0 1px rgb(0 0 0 / 0.2);
    }
    .quote .total {
      font-weight: 700;
    }
    .contact {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }
    .status {
      width: 180px;
    }
  `,
  template: `
    <section class="page">
      <header class="page-header"><h1>Contatos</h1></header>

      <div class="filters">
        <mat-chip-listbox
          aria-label="Filtrar por status"
          [value]="statusFilter()"
          (change)="setStatus($event.value)"
        >
          <mat-chip-option value="">Todos</mat-chip-option>
          @for (s of statuses; track s) {
            <mat-chip-option [value]="s">
              {{ labels[s].label }} ({{ leads.value()?.byStatus?.[s] ?? 0 }})
            </mat-chip-option>
          }
        </mat-chip-listbox>
        <mat-form-field>
          <mat-label>Buscar por nome, e-mail ou telefone</mat-label>
          <input
            matInput
            [ngModel]="search()"
            (ngModelChange)="onSearch($event)"
          />
        </mat-form-field>
      </div>

      @if (leads.error()) {
        <p class="panel">{{ message(leads.error()) }}</p>
      } @else {
        <div class="list">
          @for (lead of leads.value()?.items ?? []; track lead.id) {
            <article>
              <div class="top">
                <h2>{{ lead.name }}</h2>
                <mat-form-field class="status">
                  <mat-label>Status</mat-label>
                  <mat-select
                    [value]="lead.status"
                    (valueChange)="changeStatus(lead, $event)"
                  >
                    @for (s of statuses; track s) {
                      <mat-option [value]="s">{{ labels[s].label }}</mat-option>
                    }
                  </mat-select>
                </mat-form-field>
              </div>
              <div class="meta">
                <span>{{ lead.createdAt | date: 'dd/MM/yyyy HH:mm' }}</span>
                <span>{{ sources[lead.source] }}</span>
                @if (lead.product) {
                  <span>Interesse: {{ lead.product.name }}</span>
                }
              </div>
              @if (lead.message) {
                <p class="message">{{ lead.message }}</p>
              }
              @if (lead.configuration; as c) {
                <dl class="quote">
                  @if (c.color) {
                    <dt>
                      <i [style.background]="c.color.hex"></i> Cor
                      {{ c.color.name }}
                    </dt>
                    <dd>{{ money(c.color.priceDelta) }}</dd>
                  }
                  @for (item of c.items; track item.id) {
                    <dt>{{ item.name }}</dt>
                    <dd>{{ money(item.price) }}</dd>
                  }
                  <dt class="total">
                    Total do orçamento
                    @if (c.total === null) {
                      <small>(veículo sob consulta + itens)</small>
                    }
                  </dt>
                  <dd class="total">{{ money(c.total ?? c.extrasTotal) }}</dd>
                </dl>
              }
              <div class="contact">
                @if (whatsapp(lead); as url) {
                  <a mat-flat-button [href]="url" target="_blank" rel="noopener"
                    >WhatsApp</a
                  >
                }
                @if (lead.phone) {
                  <a mat-stroked-button [href]="'tel:' + lead.phone"
                    >Ligar {{ lead.phone }}</a
                  >
                }
                @if (lead.email) {
                  <a mat-stroked-button [href]="'mailto:' + lead.email">{{
                    lead.email
                  }}</a>
                }
                @if (lead.status !== 'CONVERTED' && lead.status !== 'LOST') {
                  <a
                    mat-stroked-button
                    routerLink="/vendas/nova"
                    [queryParams]="{ lead: lead.id }"
                    >Registrar venda</a
                  >
                }
                @if (isAdmin()) {
                  <button
                    mat-button
                    type="button"
                    title="Apaga o contato e os dados pessoais de vez (pedido do titular, LGPD)"
                    (click)="remove(lead)"
                  >
                    Excluir dados
                  </button>
                }
              </div>
            </article>
          } @empty {
            @if (leads.value()) {
              <p class="empty">Nenhum contato encontrado.</p>
            } @else {
              <p class="muted">Carregando…</p>
            }
          }
        </div>
        <mat-paginator
          [length]="leads.value()?.total ?? 0"
          [pageIndex]="page()"
          [pageSize]="pageSize()"
          [pageSizeOptions]="[10, 20, 50]"
          (page)="onPage($event)"
        />
      }
    </section>
  `,
})
export class LeadsPage {
  private readonly api = inject(StoreApi);
  private readonly notify = inject(Notify);
  private readonly auth = inject(AuthStore);
  protected readonly isAdmin = () =>
    this.auth.activeTenant()?.role === 'STORE_ADMIN';
  private searchTimer?: ReturnType<typeof setTimeout>;

  /** Filtro inicial vindo da URL (?status=NEW). */
  readonly status = input<string>('');

  protected readonly statuses = Object.values(LeadStatus);
  protected readonly labels = STATUS_LABELS.lead;
  protected readonly statusFilter = linkedSignal(() => this.status() ?? '');
  protected readonly search = signal('');
  protected readonly page = signal(0);
  protected readonly pageSize = signal(20);
  protected readonly whatsapp = whatsappLink;

  protected readonly leads = resource({
    params: () => ({
      status: this.statusFilter(),
      search: this.search(),
      page: this.page() + 1,
      pageSize: this.pageSize(),
    }),
    loader: ({ params }) => this.api.leads(params),
  });

  protected setStatus(value: string | undefined): void {
    this.statusFilter.set(value ?? '');
    this.page.set(0);
  }

  protected onSearch(value: string): void {
    clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => {
      this.search.set(value);
      this.page.set(0);
    }, 300);
  }

  protected onPage(event: PageEvent): void {
    this.page.set(event.pageIndex);
    this.pageSize.set(event.pageSize);
  }

  /** Exclusão a pedido do titular (LGPD). Não há como desfazer. */
  protected async remove(lead: Lead): Promise<void> {
    if (
      !confirm(
        `Excluir definitivamente o contato de ${lead.name}? Use só a pedido do titular dos dados.`,
      )
    ) {
      return;
    }
    try {
      await this.api.deleteLead(lead.id);
      this.notify.success('Contato excluído');
      this.leads.reload();
    } catch (error) {
      this.notify.error(error);
    }
  }

  protected async changeStatus(lead: Lead, status: LeadStatus): Promise<void> {
    try {
      await this.api.updateLeadStatus(lead.id, status);
      this.notify.success(`${lead.name}: ${this.labels[status].label}`);
      this.leads.reload();
    } catch (error) {
      this.notify.error(error);
    }
  }

  protected readonly message = (error: unknown) => errorMessage(error);
  protected readonly sources: Record<LeadSource, string> = {
    PRODUCT_PAGE: 'Página do veículo',
    CONTACT_FORM: 'Formulário de contato',
    CONFIGURATOR: 'Orçamento do configurador',
  };
  protected readonly money = (value: string) =>
    Number(value).toLocaleString('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    });
}

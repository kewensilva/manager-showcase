import { BreakpointObserver } from '@angular/cdk/layout';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  resource,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatToolbarModule } from '@angular/material/toolbar';
import {
  Router,
  RouterLink,
  RouterLinkActive,
  RouterOutlet,
} from '@angular/router';
import { AuthStore } from '@manager-showcase/admin/auth';
import { Notify, ROLE_LABELS } from '@manager-showcase/admin/ui';
import { map } from 'rxjs';
import { StoreApi } from '../core/store-api';

interface NavItem {
  path: string;
  icon: string;
  label: string;
  adminOnly?: boolean;
}

const NAV: { section: string; items: NavItem[] }[] = [
  {
    section: 'Vendas',
    items: [
      { path: '/dashboard', icon: 'space_dashboard', label: 'Início' },
      { path: '/produtos', icon: 'electric_moped', label: 'Veículos' },
      { path: '/leads', icon: 'forum', label: 'Contatos' },
    ],
  },
  {
    section: 'Pós-venda',
    items: [
      { path: '/clientes', icon: 'person', label: 'Clientes' },
      { path: '/vendas', icon: 'receipt_long', label: 'Vendas' },
      { path: '/oficina', icon: 'handyman', label: 'Oficina' },
      { path: '/revisoes', icon: 'event_repeat', label: 'Revisões' },
      { path: '/garantias', icon: 'verified_user', label: 'Garantias' },
    ],
  },
  {
    section: 'Loja',
    items: [
      {
        path: '/loja',
        icon: 'storefront',
        label: 'Dados da loja',
        adminOnly: true,
      },
      { path: '/equipe', icon: 'group', label: 'Equipe', adminOnly: true },
    ],
  },
];

@Component({
  selector: 'sa-shell',
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    MatSidenavModule,
    MatToolbarModule,
    MatIconModule,
    MatButtonModule,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'adm-shell' },
  template: `
    <mat-sidenav-container>
      <mat-sidenav
        #sidenav
        [mode]="mobile() ? 'over' : 'side'"
        [opened]="!mobile()"
      >
        <div class="adm-side">
          <a class="adm-brand" routerLink="/dashboard">
            <span class="mark" aria-hidden="true">
              <img src="brand/mark.png" alt="" width="29" height="17" />
            </span>
            <span>
              <strong><span class="gestor">GESTOR</span>MOOV</strong>
              <small>Painel da loja</small>
            </span>
          </a>

          <div class="adm-context">
            <span>
              <strong>{{ auth.activeTenant()?.tenantName }}</strong>
              <small>{{ roleLabel() }}</small>
            </span>
            @if (auth.memberships().length > 1) {
              <select
                aria-label="Trocar de loja"
                (change)="switchTenant($any($event.target).value)"
              >
                @for (m of auth.memberships(); track m.tenantId) {
                  <option
                    [value]="m.tenantId"
                    [selected]="m.tenantId === auth.activeTenant()?.tenantId"
                  >
                    {{ m.tenantName }}
                  </option>
                }
              </select>
            }
          </div>

          <nav class="adm-nav" aria-label="Menu do painel">
            @for (group of navItems(); track group.section) {
              <span class="adm-section">{{ group.section }}</span>
              @for (item of group.items; track item.path) {
                <a
                  [routerLink]="item.path"
                  routerLinkActive="active"
                  ariaCurrentWhenActive="page"
                  (click)="mobile() && sidenav.close()"
                >
                  <mat-icon fontSet="material-symbols-outlined">{{
                    item.icon
                  }}</mat-icon>
                  {{ item.label }}
                </a>
              }
            }
          </nav>

          <div class="adm-bottom">
            @if (storefrontUrl(); as url) {
              <a [href]="url" target="_blank" rel="noopener">
                <mat-icon fontSet="material-symbols-outlined"
                  >open_in_new</mat-icon
                >
                Ver minha vitrine
              </a>
            }
            <button type="button" (click)="logout()">
              <mat-icon fontSet="material-symbols-outlined">logout</mat-icon>
              Sair
            </button>
          </div>
        </div>
      </mat-sidenav>

      <mat-sidenav-content>
        <mat-toolbar class="adm-topbar">
          @if (mobile()) {
            <button
              mat-icon-button
              aria-label="Abrir menu"
              (click)="sidenav.toggle()"
            >
              <mat-icon fontSet="material-symbols-outlined">menu</mat-icon>
            </button>
          }
          <span class="spacer"></span>
          @if (storefrontUrl()) {
            <span class="adm-live">Vitrine no ar</span>
          }
          <div class="adm-user">
            <span class="initials" aria-hidden="true">{{
              initials(auth.user()?.name)
            }}</span>
            <span class="who"
              >{{ auth.user()?.name }}
              <small>{{ auth.user()?.email }}</small></span
            >
          </div>
        </mat-toolbar>
        <router-outlet />
      </mat-sidenav-content>
    </mat-sidenav-container>
  `,
})
export class Shell {
  protected readonly auth = inject(AuthStore);
  private readonly router = inject(Router);
  private readonly notify = inject(Notify);

  protected readonly mobile = toSignal(
    inject(BreakpointObserver)
      .observe('(max-width: 900px)')
      .pipe(map((state) => state.matches)),
    { initialValue: false },
  );
  protected readonly isAdmin = computed(
    () => this.auth.activeTenant()?.role === 'STORE_ADMIN',
  );
  protected readonly navItems = computed(() =>
    NAV.map((group) => ({
      ...group,
      items: group.items.filter((item) => !item.adminOnly || this.isAdmin()),
    })).filter((group) => group.items.length),
  );
  private readonly api = inject(StoreApi);
  private readonly overview = resource({
    loader: () => this.api.overview(),
  });
  /** Link da vitrine, só quando ela está publicada. */
  protected readonly storefrontUrl = computed(() => {
    const storefront = this.overview.value()?.storefront;
    return storefront?.status === 'PUBLISHED' ? storefront.url : null;
  });
  protected readonly roleLabel = computed(
    () => ROLE_LABELS[this.auth.activeTenant()?.role ?? ''] ?? '',
  );

  /**
   * Troca a loja ativa e recarrega o painel do zero, para que nenhum dado da
   * loja anterior fique em tela. A sessão volta pelo cookie, já na nova loja.
   */
  protected async switchTenant(tenantId: string): Promise<void> {
    try {
      await this.auth.switchTenant(tenantId);
      window.location.assign('/dashboard');
    } catch (error) {
      this.notify.error(error);
    }
  }

  /** "Volt Motos" = "VM"; "Ana" = "A". */
  protected initials(name: string | null | undefined): string {
    return (name ?? '')
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((word) => word[0]?.toUpperCase())
      .join('');
  }

  protected async logout(): Promise<void> {
    await this.auth.logout();
    await this.router.navigate(['/login']);
  }
}

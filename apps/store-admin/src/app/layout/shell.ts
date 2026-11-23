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
  styles: `
    :host {
      display: block;
      height: 100dvh;
    }
    mat-sidenav-container {
      height: 100%;
      background: var(--sa-bg);
    }
    mat-sidenav {
      width: 264px;
      border: 0;
      border-radius: 0;
      background: var(--sa-sidebar);
      color: #e6ebf2;
    }
    .side {
      display: flex;
      flex-direction: column;
      gap: 20px;
      min-height: 100%;
      padding: 20px 14px;
      box-sizing: border-box;
    }
    .logo {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 0 6px;
      color: #fff;
      text-decoration: none;
    }
    /* Símbolo da marca sobre fundo claro: o cinza do "M" some no chumbo. */
    .mark {
      display: grid;
      flex: none;
      place-items: center;
      width: 44px;
      height: 44px;
      border-radius: 12px;
      background: #fff;
    }
    .mark img {
      width: 38px;
      height: auto;
    }
    .logo strong .gestor {
      color: #ff7a26;
    }
    .logo strong {
      display: block;
      font:
        700 16px/1.1 Inter,
        system-ui,
        sans-serif;
      letter-spacing: -0.01em;
    }
    .logo small {
      color: #8a96a8;
      font-size: 12px;
    }
    .store {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 12px;
      border: 1px solid var(--sa-sidebar-border);
      border-radius: 14px;
      background: #242933;
    }
    .avatar {
      display: grid;
      flex: none;
      place-items: center;
      width: 36px;
      height: 36px;
      border-radius: 10px;
      background: #3b4250;
      color: #ffb27a;
      font-weight: 700;
      font-size: 14px;
    }
    .store-info {
      min-width: 0;
    }
    .store-info strong {
      display: block;
      overflow: hidden;
      font-size: 14px;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .store-info small {
      color: #8a96a8;
      font-size: 12px;
    }
    .switcher {
      display: grid;
      gap: 6px;
      color: #8a96a8;
      font-size: 12px;
    }
    .switcher select {
      min-height: 38px;
      padding: 0 10px;
      border: 1px solid var(--sa-sidebar-border);
      border-radius: 10px;
      background: #242933;
      color: #e6ebf2;
      font: inherit;
      font-size: 14px;
    }
    nav {
      display: grid;
      gap: 2px;
    }
    .section {
      margin: 14px 10px 6px;
      color: #5f6b7c;
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.08em;
      text-transform: uppercase;
    }
    nav a,
    .bottom a,
    .bottom button {
      display: flex;
      align-items: center;
      gap: 12px;
      min-height: 42px;
      padding: 0 12px;
      border: 0;
      border-radius: 10px;
      background: none;
      color: #b6c0ce;
      font:
        500 14px/1 Inter,
        system-ui,
        sans-serif;
      text-decoration: none;
      cursor: pointer;
      transition:
        background 0.12s,
        color 0.12s;
    }
    nav a:hover,
    .bottom a:hover,
    .bottom button:hover {
      background: #353c48;
      color: #fff;
    }
    nav a.active {
      background: rgb(0 119 225 / 0.28);
      color: #fff;
      box-shadow: inset 3px 0 0 var(--brand-orange);
      font-weight: 600;
    }
    nav a.active mat-icon {
      font-variation-settings: 'FILL' 1;
    }
    .bottom {
      display: grid;
      gap: 2px;
      margin-top: auto;
      padding-top: 14px;
      border-top: 1px solid var(--sa-sidebar-border);
    }
    mat-icon {
      flex: none;
    }
    mat-toolbar {
      position: sticky;
      top: 0;
      z-index: 2;
      gap: 12px;
      height: 64px;
      padding: 0 28px;
      background: color-mix(in srgb, var(--sa-bg) 85%, transparent);
      backdrop-filter: blur(10px);
      border-bottom: 1px solid var(--sa-border);
    }
    @media (max-width: 600px) {
      mat-toolbar {
        padding: 0 12px;
      }
    }
    .spacer {
      flex: 1;
    }
    .published {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 6px 12px;
      border-radius: 999px;
      background: var(--sa-accent-soft);
      color: var(--sa-accent);
      font:
        600 13px/1 Inter,
        system-ui,
        sans-serif;
    }
    .published::before {
      content: '';
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: currentColor;
      box-shadow: 0 0 0 3px color-mix(in srgb, currentColor 25%, transparent);
    }
    .user {
      display: flex;
      align-items: center;
      gap: 10px;
      min-width: 0;
    }
    .user .avatar {
      width: 34px;
      height: 34px;
      border-radius: 50%;
      background: var(--sa-accent-soft);
      color: var(--sa-accent);
      font-size: 13px;
    }
    .user span {
      overflow: hidden;
      font:
        500 14px/1.2 Inter,
        system-ui,
        sans-serif;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .user small {
      display: block;
      color: var(--sa-text-soft);
      font-size: 12px;
      font-weight: 400;
    }
    @media (max-width: 600px) {
      .published,
      .user > span:not(.avatar) {
        display: none;
      }
    }
  `,
  template: `
    <mat-sidenav-container>
      <mat-sidenav
        #sidenav
        [mode]="mobile() ? 'over' : 'side'"
        [opened]="!mobile()"
      >
        <div class="side">
          <a class="logo" routerLink="/dashboard">
            <span class="mark" aria-hidden="true">
              <img src="brand/mark.png" alt="" width="38" height="23" />
            </span>
            <span>
              <strong><span class="gestor">GESTOR</span>MOOV</strong>
              <small>Painel da loja</small>
            </span>
          </a>

          <div class="store">
            <span class="avatar" aria-hidden="true">{{
              initials(auth.activeTenant()?.tenantName)
            }}</span>
            <span class="store-info">
              <strong>{{ auth.activeTenant()?.tenantName }}</strong>
              <small>{{ roleLabel() }}</small>
            </span>
          </div>

          @if (auth.memberships().length > 1) {
            <label class="switcher"
              >Trocar de loja
              <select (change)="switchTenant($any($event.target).value)">
                @for (m of auth.memberships(); track m.tenantId) {
                  <option
                    [value]="m.tenantId"
                    [selected]="m.tenantId === auth.activeTenant()?.tenantId"
                  >
                    {{ m.tenantName }}
                  </option>
                }
              </select>
            </label>
          }

          <nav aria-label="Menu do painel">
            @for (group of navItems(); track group.section) {
              <span class="section">{{ group.section }}</span>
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

          <div class="bottom">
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
        <mat-toolbar>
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
            <span class="published">Vitrine no ar</span>
          }
          <div class="user">
            <span class="avatar" aria-hidden="true">{{
              initials(auth.user()?.name)
            }}</span>
            <span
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

  /** "Volt Motos" → "VM"; "Ana" → "A". */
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

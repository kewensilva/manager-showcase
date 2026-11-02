import { BreakpointObserver } from '@angular/cdk/layout';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatListModule } from '@angular/material/list';
import { MatSelectModule } from '@angular/material/select';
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

interface NavItem {
  path: string;
  icon: string;
  label: string;
  adminOnly?: boolean;
}

const NAV: NavItem[] = [
  { path: '/dashboard', icon: 'space_dashboard', label: 'Início' },
  { path: '/produtos', icon: 'electric_moped', label: 'Veículos' },
  { path: '/leads', icon: 'forum', label: 'Contatos' },
  {
    path: '/loja',
    icon: 'storefront',
    label: 'Dados da loja',
    adminOnly: true,
  },
  { path: '/equipe', icon: 'group', label: 'Equipe', adminOnly: true },
];

@Component({
  selector: 'sa-shell',
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    MatSidenavModule,
    MatToolbarModule,
    MatListModule,
    MatIconModule,
    MatButtonModule,
    MatSelectModule,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host {
      display: block;
      height: 100dvh;
    }
    mat-sidenav-container {
      height: 100%;
    }
    mat-sidenav {
      width: 248px;
      border-right: 1px solid var(--mat-sys-outline-variant);
    }
    .brand {
      padding: 20px 16px 4px;
      font: var(--mat-sys-title-medium);
    }
    .brand small {
      display: block;
      color: var(--mat-sys-on-surface-variant);
      font: var(--mat-sys-label-medium);
    }
    .switcher {
      padding: 8px 16px;
    }
    .switcher mat-form-field {
      width: 100%;
    }
    mat-toolbar {
      position: sticky;
      top: 0;
      z-index: 2;
      gap: 8px;
      background: var(--mat-sys-surface);
      border-bottom: 1px solid var(--mat-sys-outline-variant);
    }
    .spacer {
      flex: 1;
    }
    .user {
      font: var(--mat-sys-body-medium);
      color: var(--mat-sys-on-surface-variant);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .active {
      background: var(--mat-sys-secondary-container);
    }
  `,
  template: `
    <mat-sidenav-container>
      <mat-sidenav
        #sidenav
        [mode]="mobile() ? 'over' : 'side'"
        [opened]="!mobile()"
      >
        <div class="brand">
          {{ auth.activeTenant()?.tenantName }}
          <small>{{ roleLabel() }}</small>
        </div>
        @if (auth.memberships().length > 1) {
          <div class="switcher">
            <mat-form-field>
              <mat-label>Loja</mat-label>
              <mat-select
                [value]="auth.activeTenant()?.tenantId"
                (valueChange)="switchTenant($event)"
              >
                @for (m of auth.memberships(); track m.tenantId) {
                  <mat-option [value]="m.tenantId">{{
                    m.tenantName
                  }}</mat-option>
                }
              </mat-select>
            </mat-form-field>
          </div>
        }
        <mat-nav-list>
          @for (item of navItems(); track item.path) {
            <a
              mat-list-item
              [routerLink]="item.path"
              routerLinkActive="active"
              (click)="mobile() && sidenav.close()"
            >
              <mat-icon matListItemIcon fontSet="material-symbols-outlined">{{
                item.icon
              }}</mat-icon>
              <span matListItemTitle>{{ item.label }}</span>
            </a>
          }
        </mat-nav-list>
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
          <span class="user">{{ auth.user()?.name }}</span>
          <button
            mat-icon-button
            aria-label="Sair"
            title="Sair"
            (click)="logout()"
          >
            <mat-icon fontSet="material-symbols-outlined">logout</mat-icon>
          </button>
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
    NAV.filter((item) => !item.adminOnly || this.isAdmin()),
  );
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

  protected async logout(): Promise<void> {
    await this.auth.logout();
    await this.router.navigate(['/login']);
  }
}

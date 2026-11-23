import { BreakpointObserver } from '@angular/cdk/layout';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatListModule } from '@angular/material/list';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatToolbarModule } from '@angular/material/toolbar';
import {
  Router,
  RouterLink,
  RouterLinkActive,
  RouterOutlet,
} from '@angular/router';
import { AuthStore } from '@manager-showcase/admin/auth';
import { map } from 'rxjs';

const NAV = [
  { path: '/dashboard', icon: 'space_dashboard', label: 'Dashboard' },
  { path: '/lojas', icon: 'storefront', label: 'Lojas' },
  { path: '/usuarios', icon: 'group', label: 'Usuários' },
  { path: '/auditoria', icon: 'history', label: 'Auditoria' },
];

@Component({
  selector: 'ma-shell',
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    MatSidenavModule,
    MatToolbarModule,
    MatListModule,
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
    }
    mat-sidenav {
      width: 240px;
      border-right: 1px solid var(--mat-sys-outline-variant);
    }
    .brand {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 20px 16px 12px;
      font: var(--mat-sys-title-medium);
      font-weight: 700;
    }
    .brand .gestor {
      color: var(--brand-orange);
    }
    .brand small {
      display: block;
      color: var(--mat-sys-on-surface-variant);
      font: var(--mat-sys-label-medium);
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
        #nav
        [mode]="mobile() ? 'over' : 'side'"
        [opened]="!mobile()"
      >
        <div class="brand">
          <img src="brand/mark.png" alt="" width="40" height="24" />
          <span
            ><span class="gestor">GESTOR</span>MOOV<small
              >Master Admin</small
            ></span
          >
        </div>
        <mat-nav-list>
          @for (item of navItems; track item.path) {
            <a
              mat-list-item
              [routerLink]="item.path"
              routerLinkActive="active"
              (click)="mobile() && nav.close()"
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
              (click)="nav.toggle()"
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
  protected readonly navItems = NAV;
  protected readonly mobile = toSignal(
    inject(BreakpointObserver)
      .observe('(max-width: 900px)')
      .pipe(map((state) => state.matches)),
    { initialValue: false },
  );

  protected async logout(): Promise<void> {
    await this.auth.logout();
    await this.router.navigate(['/login']);
  }
}

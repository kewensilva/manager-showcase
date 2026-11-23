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
  { path: '/dashboard', icon: 'space_dashboard', label: 'Visão geral' },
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
    MatIconModule,
    MatButtonModule,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'adm-shell' },
  template: `
    <mat-sidenav-container>
      <mat-sidenav
        #nav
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
              <small>Administração da plataforma</small>
            </span>
          </a>

          <nav class="adm-nav" aria-label="Menu da plataforma">
            <span class="adm-section">Plataforma</span>
            @for (item of navItems; track item.path) {
              <a
                [routerLink]="item.path"
                routerLinkActive="active"
                ariaCurrentWhenActive="page"
                (click)="mobile() && nav.close()"
              >
                <mat-icon fontSet="material-symbols-outlined">{{
                  item.icon
                }}</mat-icon>
                {{ item.label }}
              </a>
            }
          </nav>

          <div class="adm-bottom">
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
              (click)="nav.toggle()"
            >
              <mat-icon fontSet="material-symbols-outlined">menu</mat-icon>
            </button>
          }
          <span class="spacer"></span>
          <div class="adm-user">
            <span class="initials" aria-hidden="true">{{ initials() }}</span>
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
  protected readonly navItems = NAV;
  protected readonly initials = computed(() =>
    (this.auth.user()?.name ?? '')
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((word) => word[0]?.toUpperCase())
      .join(''),
  );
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

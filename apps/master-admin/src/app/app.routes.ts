import { Route } from '@angular/router';
import {
  InviteAcceptPage,
  LoginPage,
  LoginPageData,
  guestGuard,
  sessionGuard,
} from '@manager-showcase/admin/auth';

export const appRoutes: Route[] = [
  {
    path: 'login',
    component: LoginPage,
    canActivate: [guestGuard('platform')],
    title: 'Entrar · Master Admin',
    data: {
      title: 'Master Admin',
      subtitle: 'Administração da plataforma de vitrines',
      highlights: [
        'Cadastre lojas e publique vitrines',
        'Domínios próprios com verificação automática',
        'Auditoria de tudo o que muda na plataforma',
      ],
      audience: 'platform',
    } satisfies LoginPageData,
  },
  {
    path: 'convite',
    component: InviteAcceptPage,
    title: 'Convite · Master Admin',
  },
  {
    path: '',
    loadComponent: () => import('./layout/shell').then((m) => m.Shell),
    canActivate: [sessionGuard('platform')],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      {
        path: 'dashboard',
        title: 'Visão geral · Master Admin',
        loadComponent: () =>
          import('./pages/dashboard/dashboard-page').then(
            (m) => m.DashboardPage,
          ),
      },
      {
        path: 'lojas',
        title: 'Lojas · Master Admin',
        loadComponent: () =>
          import('./pages/tenants/tenants-page').then((m) => m.TenantsPage),
      },
      {
        path: 'lojas/nova',
        title: 'Nova loja · Master Admin',
        loadComponent: () =>
          import('./pages/tenants/tenant-create-page').then(
            (m) => m.TenantCreatePage,
          ),
      },
      {
        path: 'lojas/:id',
        title: 'Loja · Master Admin',
        loadComponent: () =>
          import('./pages/tenants/tenant-detail-page').then(
            (m) => m.TenantDetailPage,
          ),
      },
      {
        path: 'usuarios',
        title: 'Usuários · Master Admin',
        loadComponent: () =>
          import('./pages/users/users-page').then((m) => m.UsersPage),
      },
      {
        path: 'auditoria',
        title: 'Auditoria · Master Admin',
        loadComponent: () =>
          import('./pages/audit/audit-page').then((m) => m.AuditPage),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];

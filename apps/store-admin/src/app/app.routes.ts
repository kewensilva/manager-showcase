import { Route } from '@angular/router';
import {
  InviteAcceptPage,
  LoginPage,
  LoginPageData,
  guestGuard,
  sessionGuard,
} from '@manager-showcase/admin/auth';
import { storeAdminGuard } from './core/store-admin.guard';

export const appRoutes: Route[] = [
  {
    path: 'login',
    component: LoginPage,
    canActivate: [guestGuard('store')],
    title: 'Entrar · Painel da loja',
    data: {
      title: 'Painel da loja',
      subtitle: 'Gerencie seus veículos, contatos e informações',
      audience: 'store',
      highlights: [
        'Cadastre veículos com ficha técnica completa',
        'Receba contatos e cliques no WhatsApp',
        'Vitrine com comparador e regras da CONTRAN 996',
      ],
    } satisfies LoginPageData,
  },
  {
    path: 'convite',
    component: InviteAcceptPage,
    title: 'Convite · Painel da loja',
  },
  {
    path: '',
    loadComponent: () => import('./layout/shell').then((m) => m.Shell),
    canActivate: [sessionGuard('store')],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      {
        path: 'dashboard',
        title: 'Início · Painel da loja',
        loadComponent: () =>
          import('./pages/dashboard/dashboard-page').then(
            (m) => m.DashboardPage,
          ),
      },
      {
        path: 'produtos',
        title: 'Veículos · Painel da loja',
        loadComponent: () =>
          import('./pages/products/products-page').then((m) => m.ProductsPage),
      },
      {
        path: 'produtos/novo',
        title: 'Novo veículo · Painel da loja',
        loadComponent: () =>
          import('./pages/products/product-edit-page').then(
            (m) => m.ProductEditPage,
          ),
      },
      {
        path: 'produtos/:id',
        title: 'Veículo · Painel da loja',
        loadComponent: () =>
          import('./pages/products/product-edit-page').then(
            (m) => m.ProductEditPage,
          ),
      },
      {
        path: 'leads',
        title: 'Contatos · Painel da loja',
        loadComponent: () =>
          import('./pages/leads/leads-page').then((m) => m.LeadsPage),
      },
      {
        path: 'clientes',
        title: 'Clientes · Painel da loja',
        loadComponent: () =>
          import('./pages/aftersales/customers-page').then(
            (m) => m.CustomersPage,
          ),
      },
      {
        path: 'clientes/:id',
        title: 'Cliente · Painel da loja',
        loadComponent: () =>
          import('./pages/aftersales/customer-page').then(
            (m) => m.CustomerPage,
          ),
      },
      {
        path: 'vendas',
        title: 'Vendas · Painel da loja',
        loadComponent: () =>
          import('./pages/aftersales/sales-page').then((m) => m.SalesPage),
      },
      {
        path: 'vendas/nova',
        title: 'Registrar venda · Painel da loja',
        loadComponent: () =>
          import('./pages/aftersales/sale-form-page').then(
            (m) => m.SaleFormPage,
          ),
      },
      {
        path: 'vendas/:id',
        title: 'Venda · Painel da loja',
        loadComponent: () =>
          import('./pages/aftersales/sale-page').then((m) => m.SalePage),
      },
      {
        path: 'oficina',
        title: 'Oficina · Painel da loja',
        loadComponent: () =>
          import('./pages/aftersales/service-orders-page').then(
            (m) => m.ServiceOrdersPage,
          ),
      },
      {
        path: 'oficina/nova',
        title: 'Nova OS · Painel da loja',
        loadComponent: () =>
          import('./pages/aftersales/service-order-form-page').then(
            (m) => m.ServiceOrderFormPage,
          ),
      },
      {
        path: 'oficina/:id',
        title: 'Ordem de serviço · Painel da loja',
        loadComponent: () =>
          import('./pages/aftersales/service-order-page').then(
            (m) => m.ServiceOrderPage,
          ),
      },
      {
        path: 'revisoes',
        title: 'Revisões · Painel da loja',
        loadComponent: () =>
          import('./pages/aftersales/maintenance-page').then(
            (m) => m.MaintenancePage,
          ),
      },
      {
        path: 'garantias',
        title: 'Garantias · Painel da loja',
        loadComponent: () =>
          import('./pages/aftersales/warranties-page').then(
            (m) => m.WarrantiesPage,
          ),
      },
      {
        path: 'loja',
        title: 'Dados da loja · Painel da loja',
        canActivate: [storeAdminGuard],
        loadComponent: () =>
          import('./pages/settings/settings-page').then((m) => m.SettingsPage),
      },
      {
        path: 'equipe',
        title: 'Equipe · Painel da loja',
        canActivate: [storeAdminGuard],
        loadComponent: () =>
          import('./pages/team/team-page').then((m) => m.TeamPage),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];

import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  RouterStateSnapshot,
  UrlTree,
  provideRouter,
} from '@angular/router';
import { AuthStore, type MembershipView } from '@manager-showcase/admin/auth';
import { storeAdminGuard } from './store-admin.guard';

describe('storeAdminGuard', () => {
  const activeTenant = signal<MembershipView | null>(null);

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AuthStore, useValue: { activeTenant } },
      ],
    });
  });

  const run = () =>
    TestBed.runInInjectionContext(() =>
      storeAdminGuard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot),
    );

  it('libera administrador da loja', () => {
    activeTenant.set({
      tenantId: 't',
      tenantName: 'Loja',
      tenantSlug: 'loja',
      role: 'STORE_ADMIN',
    });
    expect(run()).toBe(true);
  });

  it('manda operador de volta ao início', () => {
    activeTenant.set({
      tenantId: 't',
      tenantName: 'Loja',
      tenantSlug: 'loja',
      role: 'STORE_OPERATOR',
    });
    const result = run();
    expect(result).toBeInstanceOf(UrlTree);
    expect(String(result)).toBe('/dashboard');
  });
});

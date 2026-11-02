import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthStore } from '@manager-showcase/admin/auth';

/**
 * Telas só de administradores da loja (dados comerciais, equipe). A API
 * também recusa; aqui só evitamos mostrar uma tela que daria 403.
 */
export const storeAdminGuard: CanActivateFn = () => {
  const auth = inject(AuthStore);
  return auth.activeTenant()?.role === 'STORE_ADMIN'
    ? true
    : inject(Router).createUrlTree(['/dashboard']);
};

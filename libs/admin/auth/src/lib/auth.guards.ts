import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthStore } from './auth.store';
import { PanelAudience, sessionFitsAudience } from './session';

/**
 * Exige sessão válida para o público do painel. Na primeira navegação após
 * recarregar a página, tenta restaurar a sessão pelo cookie.
 */
export function sessionGuard(audience: PanelAudience): CanActivateFn {
  return async (_route, state) => {
    const auth = inject(AuthStore);
    const router = inject(Router);
    const session = auth.session() ?? (await auth.refresh());

    if (!session) {
      return router.createUrlTree(['/login'], {
        queryParams: { returnUrl: state.url },
      });
    }
    if (!sessionFitsAudience(session, audience)) {
      await auth.logout();
      return router.createUrlTree(['/login'], {
        queryParams: { error: 'forbidden' },
      });
    }
    return true;
  };
}

/** Para a tela de login: quem já tem sessão vai direto ao painel. */
export function guestGuard(audience: PanelAudience): CanActivateFn {
  return async () => {
    const auth = inject(AuthStore);
    const session = auth.session() ?? (await auth.refresh());
    return session && sessionFitsAudience(session, audience)
      ? inject(Router).createUrlTree(['/'])
      : true;
  };
}

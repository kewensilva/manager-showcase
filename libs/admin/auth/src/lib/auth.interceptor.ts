import {
  HttpContextToken,
  HttpErrorResponse,
  HttpInterceptorFn,
  HttpRequest,
} from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, from, switchMap, throwError } from 'rxjs';
import { AuthStore } from './auth.store';
import { API_BASE_URL } from './session';

/** Marca a requisição já repetida após refresh, para não entrar em loop. */
const RETRIED = new HttpContextToken<boolean>(() => false);

/** Rotas em que um 401 significa credencial inválida, não token expirado. */
const SESSION_ENDPOINTS = [
  '/auth/login',
  '/auth/refresh',
  '/auth/logout',
  '/auth/invites/',
];

function withToken<T>(req: HttpRequest<T>, token: string | null) {
  return token
    ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
    : req;
}

/**
 * Anexa o access token às chamadas da API. Em 401, tenta renovar a sessão uma
 * única vez e repete a requisição; se não conseguir, leva ao login.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const api = inject(API_BASE_URL);
  if (!req.url.startsWith(api)) return next(req);

  const auth = inject(AuthStore);
  const router = inject(Router);
  const path = req.url.slice(api.length);
  const isSessionCall = SESSION_ENDPOINTS.some((p) => path.startsWith(p));

  return next(withToken(req, auth.accessToken)).pipe(
    catchError((error: unknown) => {
      if (
        !(error instanceof HttpErrorResponse) ||
        error.status !== 401 ||
        isSessionCall ||
        req.context.get(RETRIED)
      ) {
        return throwError(() => error);
      }
      return from(auth.refresh()).pipe(
        switchMap((session) => {
          if (!session) {
            void router.navigate(['/login'], {
              queryParams: { returnUrl: router.url },
            });
            return throwError(() => error);
          }
          return next(
            withToken(
              req.clone({ context: req.context.set(RETRIED, true) }),
              session.accessToken,
            ),
          );
        }),
      );
    }),
  );
};

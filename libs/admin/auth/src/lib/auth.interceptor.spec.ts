import {
  HttpClient,
  provideHttpClient,
  withInterceptors,
} from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { authInterceptor } from './auth.interceptor';
import { AuthStore } from './auth.store';
import type { SessionView } from './session';

function session(token: string): SessionView {
  return {
    accessToken: token,
    expiresIn: 900,
    user: { id: 'u1', email: 'a@b.c', name: 'A', platformRole: null },
    memberships: [],
    activeTenantId: null,
  };
}

describe('authInterceptor', () => {
  let http: HttpClient;
  let backend: HttpTestingController;
  let auth: AuthStore;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpClient);
    backend = TestBed.inject(HttpTestingController);
    auth = TestBed.inject(AuthStore);
  });

  afterEach(() => backend.verify());

  async function loginAs(token: string) {
    const done = auth.login('a@b.c', 'x');
    backend.expectOne('/api/auth/login').flush(session(token));
    await done;
  }

  it('anexa o access token às chamadas da API', async () => {
    await loginAs('t1');
    const call = firstValueFrom(http.get('/api/admin/tenants'));
    const req = backend.expectOne('/api/admin/tenants');
    expect(req.request.headers.get('Authorization')).toBe('Bearer t1');
    req.flush([]);
    await call;
  });

  it('não envia token para outras origens', async () => {
    await loginAs('t1');
    const call = firstValueFrom(http.get('https://s3.example/upload'));
    const req = backend.expectOne('https://s3.example/upload');
    expect(req.request.headers.has('Authorization')).toBe(false);
    req.flush({});
    await call;
  });

  it('em 401 renova a sessão e repete a requisição uma vez', async () => {
    await loginAs('velho');
    const call = firstValueFrom(http.get('/api/admin/dashboard'));

    backend
      .expectOne('/api/admin/dashboard')
      .flush(null, { status: 401, statusText: 'Unauthorized' });
    await Promise.resolve();
    backend.expectOne('/api/auth/refresh').flush(session('novo'));
    await new Promise((resolve) => setTimeout(resolve));

    const retry = backend.expectOne('/api/admin/dashboard');
    expect(retry.request.headers.get('Authorization')).toBe('Bearer novo');
    retry.flush({ ok: true });
    await expect(call).resolves.toEqual({ ok: true });
  });

  it('sem sessão renovável leva ao login', async () => {
    await loginAs('velho');
    const navigate = vi
      .spyOn(TestBed.inject(Router), 'navigate')
      .mockResolvedValue(true);
    const call = firstValueFrom(http.get('/api/admin/dashboard'));

    backend
      .expectOne('/api/admin/dashboard')
      .flush(null, { status: 401, statusText: 'Unauthorized' });
    await Promise.resolve();
    backend
      .expectOne('/api/auth/refresh')
      .flush(null, { status: 401, statusText: 'Unauthorized' });

    await expect(call).rejects.toBeTruthy();
    expect(auth.isAuthenticated()).toBe(false);
    expect(navigate).toHaveBeenCalledWith(['/login'], expect.anything());
  });

  it('401 no login não dispara refresh', async () => {
    const done = auth.login('a@b.c', 'errada');
    backend
      .expectOne('/api/auth/login')
      .flush(
        { message: 'E-mail ou senha inválidos' },
        { status: 401, statusText: 'x' },
      );
    await expect(done).rejects.toBeTruthy();
    backend.expectNone('/api/auth/refresh');
  });
});

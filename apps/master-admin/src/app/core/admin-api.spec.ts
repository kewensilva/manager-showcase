import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AdminApi } from './admin-api';

describe('AdminApi', () => {
  let api: AdminApi;
  let backend: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    api = TestBed.inject(AdminApi);
    backend = TestBed.inject(HttpTestingController);
  });

  afterEach(() => backend.verify());

  it('omite filtros vazios na listagem de lojas', async () => {
    const call = api.tenants({
      page: 2,
      pageSize: 20,
      search: '',
      status: undefined,
    });
    const req = backend.expectOne((r) => r.url === '/api/admin/tenants');
    expect(req.request.params.keys().sort()).toEqual(['page', 'pageSize']);
    expect(req.request.params.get('page')).toBe('2');
    req.flush({ items: [], total: 0, page: 2, pageSize: 20 });
    await call;
  });

  it('envia o status da loja no corpo do PATCH', async () => {
    const call = api.updateTenantStatus('t1', 'SUSPENDED');
    const req = backend.expectOne('/api/admin/tenants/t1/status');
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({ status: 'SUSPENDED' });
    req.flush({});
    await call;
  });

  it('convida membro com e-mail e papel', async () => {
    const call = api.inviteMember('t1', 'dono@loja.test', 'STORE_ADMIN');
    const req = backend.expectOne('/api/admin/tenants/t1/invites');
    expect(req.request.body).toEqual({
      email: 'dono@loja.test',
      role: 'STORE_ADMIN',
    });
    req.flush({ id: 'i1' });
    await call;
  });
});

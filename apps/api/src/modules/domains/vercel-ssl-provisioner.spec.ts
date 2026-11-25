import { VercelSslProvisioner } from './vercel-ssl-provisioner';

function reply(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('VercelSslProvisioner', () => {
  const fetchMock = jest.fn<Promise<Response>, [URL, RequestInit]>();
  const provisioner = new VercelSslProvisioner({
    token: 'tok',
    projectId: 'storefront',
    teamId: 'team_1',
    fetch: fetchMock as unknown as typeof fetch,
  });

  beforeEach(() => fetchMock.mockReset());

  it('adiciona o domínio ao projeto da vitrine', async () => {
    fetchMock.mockImplementation(async () =>
      reply(200, { name: 'www.loja.com.br', verified: true }),
    );
    await provisioner.provision('www.loja.com.br');

    const [url, init] = fetchMock.mock.calls[0];
    expect(url.toString()).toBe(
      'https://api.vercel.com/v10/projects/storefront/domains?teamId=team_1',
    );
    expect(init).toMatchObject({
      method: 'POST',
      body: '{"name":"www.loja.com.br"}',
    });
    expect((init.headers as Record<string, string>)['Authorization']).toBe(
      'Bearer tok',
    );
  });

  it('domínio já no projeto não é erro', async () => {
    fetchMock
      .mockResolvedValueOnce(
        reply(409, {
          error: { code: 'domain_already_in_use_by_project', message: 'x' },
        }),
      )
      .mockResolvedValueOnce(reply(200, { verified: true }))
      .mockResolvedValueOnce(reply(200, { misconfigured: false }));
    await expect(
      provisioner.provision('www.loja.com.br'),
    ).resolves.toBeUndefined();
    expect(fetchMock.mock.calls[2][0].toString()).toBe(
      'https://api.vercel.com/v6/domains/www.loja.com.br/config?projectIdOrName=storefront&teamId=team_1',
    );
  });

  it('DNS que ainda não aponta para a Vercel não ativa o domínio', async () => {
    fetchMock
      .mockResolvedValueOnce(reply(200, {}))
      .mockResolvedValueOnce(reply(200, { verified: true }))
      .mockResolvedValueOnce(reply(200, { misconfigured: true }));
    await expect(provisioner.provision('www.loja.com.br')).rejects.toThrow(
      'ainda não aponta para a plataforma',
    );
  });

  it('verificação extra da Vercel vira erro com o registro a criar', async () => {
    fetchMock
      .mockResolvedValueOnce(reply(200, {}))
      .mockResolvedValueOnce(
        reply(200, {
          verified: false,
          verification: [
            { type: 'TXT', domain: '_vercel.loja.com.br', value: 'vc=abc' },
          ],
        }),
      )
      .mockResolvedValueOnce(reply(400, { error: { message: 'pendente' } }));
    await expect(provisioner.provision('www.loja.com.br')).rejects.toThrow(
      'TXT _vercel.loja.com.br com o valor vc=abc',
    );
  });

  it('domínio em uso por outra conta vira erro com a mensagem da Vercel', async () => {
    fetchMock.mockResolvedValue(
      reply(409, {
        error: {
          code: 'domain_already_in_use',
          message: 'Domain is already in use',
        },
      }),
    );
    await expect(provisioner.provision('www.loja.com.br')).rejects.toThrow(
      'Vercel 409: Domain is already in use',
    );
  });

  it('remove o domínio; 404 é aceito', async () => {
    fetchMock.mockResolvedValue(
      reply(404, { error: { message: 'not found' } }),
    );
    await provisioner.release('www.loja.com.br');
    const [url, init] = fetchMock.mock.calls[0];
    expect(init.method).toBe('DELETE');
    expect(url.pathname).toBe(
      '/v9/projects/storefront/domains/www.loja.com.br',
    );
  });
});

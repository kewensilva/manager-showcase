import { apiPath } from './server-api-backend';

describe('apiPath', () => {
  const host = 'volt-motos.localhost';

  it('aceita caminho relativo', () => {
    expect(apiPath('/api/public/products?pageSize=6', host)).toBe(
      '/api/public/products?pageSize=6',
    );
  });

  it('aceita URL absoluta no host da vitrine (forma que o SSR gera)', () => {
    expect(
      apiPath('http://volt-motos.localhost:4000/api/public/products?x=1', host),
    ).toBe('/api/public/products?x=1');
  });

  it('ignora outros hosts e caminhos fora de /api', () => {
    expect(apiPath('http://evil.test/api/public/products', host)).toBeNull();
    expect(
      apiPath('http://volt-motos.localhost/assets/a.png', host),
    ).toBeNull();
    expect(apiPath('https://s3.test/bucket/x.jpg', host)).toBeNull();
  });
});

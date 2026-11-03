import { LocalStorage } from './local-storage';

describe('LocalStorage', () => {
  const storage = new LocalStorage('/tmp/armazenamento', 's'.repeat(32));
  const key = 'tenants/abc-123/products/p1/foto.jpg';

  it('aceita chaves de loja e recusa fuga de pasta ou formato estranho', () => {
    expect(storage.pathFor(key)).toBe('/tmp/armazenamento/' + key);
    expect(storage.pathFor('tenants/abc/../../etc/passwd')).toBeNull();
    expect(storage.pathFor('/etc/passwd')).toBeNull();
    expect(storage.pathFor('outra/pasta/x.jpg')).toBeNull();
    expect(storage.pathFor('tenants/abc/x')).toBeNull();
  });

  it('assinatura vale só para a mesma chave, tipo e validade', () => {
    const expires = Date.now() + 60_000;
    const signature = storage.sign(key, 'image/jpeg', expires);
    expect(storage.verify(key, 'image/jpeg', expires, signature)).toBe(true);
    expect(storage.verify(key, 'image/png', expires, signature)).toBe(false);
    expect(
      storage.verify('tenants/x/y.jpg', 'image/jpeg', expires, signature),
    ).toBe(false);
    expect(storage.verify(key, 'image/jpeg', expires, 'f'.repeat(64))).toBe(
      false,
    );
  });

  it('assinatura vencida é recusada', () => {
    const expires = Date.now() - 1;
    const signature = storage.sign(key, 'image/jpeg', expires);
    expect(storage.verify(key, 'image/jpeg', expires, signature)).toBe(false);
  });

  it('tipo de conteúdo pela extensão', () => {
    expect(storage.contentTypeFor('a/b.webp')).toBe('image/webp');
    expect(storage.contentTypeFor('a/b.exe')).toBe('application/octet-stream');
  });
});

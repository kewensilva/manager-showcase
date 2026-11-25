import {
  normalizeHostname,
  registrableDomain,
} from '@manager-showcase/shared/contracts';

describe('normalizeHostname', () => {
  it.each([
    ['volt-motos.localhost', 'volt-motos.localhost'],
    ['Volt-Motos.LOCALHOST:4000', 'volt-motos.localhost'],
    ['www.loja.com.br.', 'www.loja.com.br'],
    ['www.loja.com.br, proxy.interno', 'www.loja.com.br'],
  ])('%s → %s', (input, expected) => {
    expect(normalizeHostname(input)).toBe(expected);
  });

  it.each([
    [undefined],
    [''],
    ['[::1]:4000'],
    ['loja..com'],
    ['-loja.com'],
    ['loja_com.br'],
    ['http://loja.com'],
    ['a'.repeat(64) + '.com'],
  ])('rejeita %s', (input) => {
    expect(normalizeHostname(input)).toBeNull();
  });
});

describe('registrableDomain', () => {
  it.each([
    ['loja.com.br', 'loja.com.br'],
    ['www.loja.com.br', 'loja.com.br'],
    ['loja.com', 'loja.com'],
    ['vitrine.loja.com', 'loja.com'],
    ['www.loja.app.br', 'loja.app.br'],
    ['motos.br', 'motos.br'],
  ])('%s → %s', (input, expected) => {
    expect(registrableDomain(input)).toBe(expected);
  });
});

import type { Request, Response } from 'express';
import { clientIpMiddleware } from './client-ip.middleware';

function request(headers: Record<string, string>): Request {
  const req = { headers } as unknown as Request;
  Object.defineProperty(req, 'ip', { value: '10.0.0.1', configurable: true });
  return req;
}

describe('clientIpMiddleware', () => {
  const run = (secret: string | undefined, headers: Record<string, string>) => {
    const req = request(headers);
    const next = jest.fn();
    clientIpMiddleware(secret)(req, {} as Response, next);
    expect(next).toHaveBeenCalled();
    return req.ip;
  };

  it('usa o IP do visitante com o segredo certo', () => {
    expect(
      run('s'.repeat(32), {
        'x-internal-secret': 's'.repeat(32),
        'x-client-ip': '200.1.2.3',
      }),
    ).toBe('200.1.2.3');
  });

  it('ignora o cabeçalho sem segredo, com segredo errado ou sem configuração', () => {
    expect(run('s'.repeat(32), { 'x-client-ip': '200.1.2.3' })).toBe(
      '10.0.0.1',
    );
    expect(
      run('s'.repeat(32), {
        'x-internal-secret': 'errado',
        'x-client-ip': '200.1.2.3',
      }),
    ).toBe('10.0.0.1');
    expect(
      run(undefined, {
        'x-internal-secret': 'qualquer',
        'x-client-ip': '200.1.2.3',
      }),
    ).toBe('10.0.0.1');
  });
});

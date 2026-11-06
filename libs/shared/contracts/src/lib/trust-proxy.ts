/**
 * Converte TRUST_PROXY (texto do ambiente) no valor que o Express espera em
 * `app.set('trust proxy', …)`: "true"/"false" viram booleanos e um número
 * vira a quantidade de saltos. O resto ("loopback", "uniquelocal", lista de
 * IPs/sub-redes) segue como texto. Sem isso, "true" seria lido como um IP.
 */
export function parseTrustProxy(value: string): boolean | number | string {
  const trimmed = value.trim();
  if (trimmed === 'true') return true;
  if (trimmed === 'false') return false;
  if (/^\d+$/.test(trimmed)) return Number(trimmed);
  return trimmed;
}

/** Hostname válido: rótulos DNS separados por ponto, sem porta. */
const HOSTNAME =
  /^(?=.{1,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)*$/;

/**
 * Normaliza o host recebido (minúsculas, sem porta, sem ponto final).
 * Retorna null para valores que não são hostnames válidos.
 */
export function normalizeHostname(
  raw: string | undefined | null,
): string | null {
  if (!raw) return null;
  const first = raw.split(',')[0].trim().toLowerCase();
  const withoutPort = first.startsWith('[') ? null : first.replace(/:\d+$/, '');
  const hostname = withoutPort?.replace(/\.$/, '') ?? null;
  return hostname && HOSTNAME.test(hostname) ? hostname : null;
}

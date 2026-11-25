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

/** Segundos níveis usados como sufixo (`.com.br`, `.co.uk`, `.net.ar`…). */
const SECOND_LEVEL = new Set(
  'adm adv app art blog co com dev eco edu eng gov ind inf log med net nom odo org rec srv tec tur vet'.split(
    ' ',
  ),
);

/**
 * Domínio registrado de um hostname: `www.loja.com.br` → `loja.com.br`.
 * Regra simples (sem a Public Suffix List): suficiente para dizer ao lojista
 * em qual zona de DNS criar cada registro.
 */
export function registrableDomain(hostname: string): string {
  const labels = hostname.split('.');
  const [second = '', top = ''] = labels.slice(-2);
  const size = top.length === 2 && SECOND_LEVEL.has(second) ? 3 : 2;
  return labels.slice(-size).join('.');
}

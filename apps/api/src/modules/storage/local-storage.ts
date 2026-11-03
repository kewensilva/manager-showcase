import { createHmac, timingSafeEqual } from 'node:crypto';
import { resolve, sep } from 'node:path';

/** Formato aceito para chaves: `tenants/<id>/<pastas>/<arquivo>.<ext>`. */
const KEY = /^tenants\/[\w-]+\/(?:[\w-]+\/)*[\w-]+\.[a-z0-9]+$/;

export const CONTENT_TYPES: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  webp: 'image/webp',
  svg: 'image/svg+xml',
  ico: 'image/x-icon',
};

/**
 * Storage em disco para desenvolvimento e demonstrações sem Docker
 * (STORAGE_DRIVER=local). Imita o fluxo do S3: o navegador faz PUT numa URL
 * assinada e com validade; a API grava em disco e serve os arquivos.
 * Recusado em produção (ver validateEnv).
 */
export class LocalStorage {
  constructor(
    private readonly root: string,
    private readonly secret: string,
  ) {}

  /** Caminho absoluto do arquivo, ou null se a chave for inválida. */
  pathFor(key: string): string | null {
    if (!KEY.test(key)) return null;
    const base = resolve(this.root);
    const path = resolve(base, key);
    return path.startsWith(base + sep) ? path : null;
  }

  sign(key: string, contentType: string, expires: number): string {
    return createHmac('sha256', this.secret)
      .update(`${key}|${contentType}|${expires}`)
      .digest('hex');
  }

  /** Confere assinatura, validade e tipo do upload. */
  verify(
    key: string,
    contentType: string | undefined,
    expires: number,
    signature: string,
    now = Date.now(),
  ): boolean {
    if (!contentType || !Number.isFinite(expires) || expires < now)
      return false;
    const expected = Buffer.from(this.sign(key, contentType, expires));
    const received = Buffer.from(signature);
    return (
      expected.length === received.length && timingSafeEqual(expected, received)
    );
  }

  contentTypeFor(key: string): string {
    return (
      CONTENT_TYPES[key.split('.').pop() ?? ''] ?? 'application/octet-stream'
    );
  }
}

import { resolveTxt } from 'node:dns/promises';
import { Injectable } from '@nestjs/common';

/**
 * Consulta de DNS isolada para poder ser substituída nos testes. Retorna os
 * valores TXT do nome (cada registro com seus pedaços concatenados), ou lista
 * vazia se o nome não existir.
 */
export abstract class DnsResolver {
  abstract txt(name: string): Promise<string[]>;
}

const NOT_FOUND = new Set([
  'ENOTFOUND',
  'ENODATA',
  'ENOTIMP',
  'EREFUSED',
  'ESERVFAIL',
]);

@Injectable()
export class NodeDnsResolver extends DnsResolver {
  async txt(name: string): Promise<string[]> {
    try {
      const records = await resolveTxt(name);
      return records.map((chunks) => chunks.join(''));
    } catch (error) {
      if (NOT_FOUND.has((error as NodeJS.ErrnoException).code ?? '')) return [];
      throw error;
    }
  }
}

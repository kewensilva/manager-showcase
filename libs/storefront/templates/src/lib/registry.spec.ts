import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { TEMPLATE_REGISTRY, resolveTemplate } from './registry';

/** Templates criados pelo seed: toda versão no banco precisa de componente. */
function seededTemplateIds(): string[] {
  const seed = readFileSync(
    resolve(__dirname, '../../../../../prisma/seed.ts'),
    'utf8',
  );
  const keys = [...seed.matchAll(/key: '([a-z]+)',\s*name:/g)].map((m) => m[1]);
  return keys.map((key) => `${key}@1`);
}

describe('TEMPLATE_REGISTRY', () => {
  it('tem componente para cada template do seed', () => {
    const ids = seededTemplateIds();
    expect(ids).toHaveLength(3);
    for (const id of ids) {
      expect(TEMPLATE_REGISTRY[id]).toBeDefined();
    }
  });

  it('cai no Clássico para versão desconhecida', () => {
    expect(resolveTemplate('futuro@9')).toBe(TEMPLATE_REGISTRY['classic@1']);
  });
});

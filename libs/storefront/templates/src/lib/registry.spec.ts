import { readFileSync, readdirSync } from 'node:fs';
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

/** Templates inseridos por migration (chegam à produção sem o seed). */
function migratedTemplateIds(): string[] {
  const dir = resolve(__dirname, '../../../../../prisma/migrations');
  return readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .flatMap((entry) => {
      const sql = readFileSync(
        resolve(dir, entry.name, 'migration.sql'),
        'utf8',
      );
      const insert = /INSERT INTO "templates"[\s\S]*?;/.exec(sql)?.[0] ?? '';
      return [...insert.matchAll(/gen_random_uuid\(\), '([a-z]+)'/g)].map(
        (m) => `${m[1]}@1`,
      );
    });
}

describe('TEMPLATE_REGISTRY', () => {
  it('tem componente para cada template do seed', () => {
    const ids = seededTemplateIds();
    expect(ids).toHaveLength(6);
    for (const id of ids) {
      expect(TEMPLATE_REGISTRY[id]).toBeDefined();
    }
  });

  it('tem componente para cada template criado por migration', () => {
    const ids = migratedTemplateIds();
    expect(ids).toEqual(['aurora@1', 'neon@1', 'pulse@1']);
    for (const id of ids) {
      expect(TEMPLATE_REGISTRY[id]).toBeDefined();
    }
  });

  it('cai no Clássico para versão desconhecida', () => {
    expect(resolveTemplate('futuro@9')).toBe(TEMPLATE_REGISTRY['classic@1']);
  });
});

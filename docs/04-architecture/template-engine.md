# Motor de templates

Diretrizes na seção 9 do [`.CLAUDE.md`](../../.CLAUDE.md).

## Princípios

- Templates são **componentes Angular** versionados no código
  (`libs/storefront/templates`, Fase 4). O banco nunca guarda HTML ou
  JavaScript.
- O banco guarda só metadados: `Template` (`key`, nome, descrição, ativo) e
  `TemplateVersion` (número, status, `configSchema`).
- Cada vitrine aponta para uma **versão fixa** (`Storefront.templateVersionId`).
  Publicar um layout novo nunca muda vitrines existentes sem uma troca
  explícita pelo Super Admin.
- Templates diferentes recebem os **mesmos dados**: tema, configurações
  comerciais, produtos, SEO. Trocar de template não altera dados da loja.

## Templates iniciais

| `key`     | Nome     | Proposta                                        |
| --------- | -------- | ----------------------------------------------- |
| `classic` | Clássico | Layout tradicional com destaque para o catálogo |
| `modern`  | Moderno  | Visual limpo com banner amplo e cards grandes   |
| `bold`    | Impacto  | Cores fortes e foco em ofertas em destaque      |

## Ciclo de vida de uma versão

```text
nova versão no código ──▶ registro TemplateVersion (ACTIVE)
                              │
             Super Admin troca a vitrine para ela (por loja)
                              │
       versão antiga ──▶ DEPRECATED (lojas que a usam continuam nela)
```

- Só versões `ACTIVE` de templates com `isActive = true` podem ser escolhidas.
- Uma loja em versão `DEPRECATED` pode manter essa versão, mas não voltar para
  ela depois de trocar.
- Remover o código de uma versão só depois que nenhuma vitrine a usar
  (`template_versions` tem FK `RESTRICT` a partir de `storefronts`).

## Registro no código (Fase 4)

O storefront terá um registro `key@versão → componente`:

```ts
export const TEMPLATE_REGISTRY = {
  'classic@1': () => import('./classic/v1').then((m) => m.ClassicV1),
  'modern@1': () => import('./modern/v1').then((m) => m.ModernV1),
  'bold@1': () => import('./bold/v1').then((m) => m.BoldV1),
};
```

Um teste vai garantir que toda `TemplateVersion` do seed tem componente
registrado.

## Contrato de dados

Todo template recebe o mesmo objeto (detalhado na Fase 4):

```ts
interface StorefrontView {
  store: { name: string; whatsappNumber: string | null; city: string | null; … };
  theme: { displayName: string; primaryColor: string; secondaryColor: string;
           logoUrl: string | null; bannerUrl: string | null; faviconUrl: string | null;
           settings: Record<string, unknown> };
  seo: { title: string; description: string; canonicalUrl: string };
}
```

As cores chegam como CSS custom properties (`--store-primary`,
`--store-secondary`) aplicadas na raiz da vitrine.

## Opções por versão (`configSchema`)

Cada versão declara, em JSON Schema, as opções visuais extras que aceita (ex.:
`showFeaturedSection`). Os valores ficam em `TenantTheme.settings`. Hoje a API
aceita qualquer objeto em `settings`; a validação contra o `configSchema` da
versão escolhida entra junto com os templates, na Fase 4.

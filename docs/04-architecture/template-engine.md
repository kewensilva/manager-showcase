# Motor de templates

Diretrizes na seção 9 do [`.CLAUDE.md`](../../.CLAUDE.md).

## Princípios

- Templates são **componentes Angular** versionados no código
  (`libs/storefront/templates`). O banco nunca guarda HTML ou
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

## Registro no código

[`libs/storefront/templates/src/lib/registry.ts`](../../libs/storefront/templates/src/lib/registry.ts)
mapeia `key@versão` para os componentes do template:

```ts
export const TEMPLATE_REGISTRY: Record<string, StorefrontTemplate> = {
  'classic@1': { layout: ClassicLayout, home: ClassicHome },
  'modern@1': { layout: ModernLayout, home: ModernHome },
  'bold@1': { layout: BoldLayout, home: BoldHome },
};
```

- Um template é **layout** (cabeçalho, navegação, rodapé, fundo e variáveis
  CSS) + **página inicial**. Catálogo, detalhe e contato são compartilhados e
  herdam o visual pelas variáveis do layout.
- Versão desconhecida cai no Clássico: a vitrine nunca quebra por falta de
  componente.
- `registry.spec.ts` garante que todo template criado pelo seed tem
  componente registrado.

Para publicar uma versão nova: criar os componentes (ex.: `classic/v2`),
registrar `'classic@2'`, criar a `TemplateVersion` 2 e trocar as vitrines pelo
Master Admin. A versão 1 continua servindo quem não trocou.

## Contrato de dados

Todos os templates recebem a mesma loja via `StoreContext`
(`StorefrontView` em `@manager-showcase/shared/contracts`): dados comerciais,
tema (cores, logo, banner, favicon, `settings`) e SEO. Produtos vêm da API
pública (`ProductCardView`, `ProductDetailView`). As cores chegam como
`--store-primary` e `--store-secondary` na raiz do documento.

## Opções por versão (`configSchema`)

Cada versão declara, em JSON Schema, as opções visuais extras que aceita (ex.:
`showFeaturedSection`). Os valores ficam em `TenantTheme.settings`. Hoje a API
aceita qualquer objeto em `settings` e os templates ainda não leem opções
extras. A validação contra o `configSchema` fica para quando um template
passar a usar uma opção.

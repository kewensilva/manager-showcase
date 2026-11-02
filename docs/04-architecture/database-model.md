# Modelo de dados

Fonte da verdade: [`prisma/schema.prisma`](../../prisma/schema.prisma).
Restrições extras em SQL: [`prisma/migrations/*_init/migration.sql`](../../prisma/migrations)
(bloco "Restrições manuais", no fim do arquivo).

## Convenções

- **IDs:** UUID v7 (`@default(uuid(7))`), ordenáveis por data de criação.
- **Tabelas** em snake_case plural (`@@map`); colunas em camelCase, como nos modelos.
- **Timestamps:** `createdAt` em tudo; `updatedAt` em entidades editáveis.
- **Normalização:** `email`, `hostname` e `slug` sempre em minúsculas (CHECK no banco).
- **Dinheiro:** `Decimal(12,2)` / `Decimal(10,2)`; nunca `float`.
- **Arquivos:** guardamos só a chave do objeto no S3 (`*Key`, `storageKey`); a URL é
  montada pela API.
- **JSON** apenas para dados sem necessidade de filtro: opções de template,
  horários, redes sociais, especificações livres, metadados de auditoria.

## Diagrama

```text
User ─< Membership >─ Tenant
User ─< InviteToken >─ Tenant?
User ─< AuditLog >─ Tenant?

Template ─< TemplateVersion ─< Storefront ── Tenant (1:1)

Tenant ── TenantTheme (1:1)
Tenant ── StoreSettings (1:1)
Tenant ─< TenantDomain
Tenant ─< Subscription >─ Plan

Tenant ─< Product ─< ProductImage
               ├── ProductSpecification (1:1)
               └─< Lead (productId opcional)
```

## Entidades

| Modelo                 | Tabela                   | Escopo     | Observações                                                                                        |
| ---------------------- | ------------------------ | ---------- | -------------------------------------------------------------------------------------------------- |
| `User`                 | `users`                  | Plataforma | `platformRole = SUPER_ADMIN` para administradores globais; `passwordHash` nulo até aceitar convite |
| `Membership`           | `memberships`            | Tenant     | Único por (usuário, loja); papel `STORE_ADMIN` ou `STORE_OPERATOR`                                 |
| `InviteToken`          | `invite_tokens`          | Ambos      | Guarda só o hash SHA-256 do token; `tenantId` nulo = convite de plataforma                         |
| `Tenant`               | `tenants`                | Plataforma | `slug` gera o subdomínio; formato `a-z0-9` com hífens, até 63 caracteres                           |
| `Template`             | `templates`              | Plataforma | `key` mapeia o componente Angular (`classic`, `modern`, `bold`)                                    |
| `TemplateVersion`      | `template_versions`      | Plataforma | `version` inteiro crescente; `configSchema` descreve as opções visuais                             |
| `Storefront`           | `storefronts`            | Tenant 1:1 | Fixa a `TemplateVersion` usada e o estado de publicação                                            |
| `TenantTheme`          | `tenant_themes`          | Tenant 1:1 | Nome exibido, cores `#RRGGBB`, logo, banner, favicon, `settings` do template                       |
| `TenantDomain`         | `tenant_domains`         | Tenant     | `hostname` único global; no máximo um `isPrimary` por loja                                         |
| `Product`              | `products`               | Tenant     | `slug` único por loja; `price` nulo = sob consulta                                                 |
| `ProductImage`         | `product_images`         | Tenant     | `position` 0 = capa                                                                                |
| `ProductSpecification` | `product_specifications` | Tenant 1:1 | Campos filtráveis (autonomia, velocidade, potência…) + `extra` livre                               |
| `Lead`                 | `leads`                  | Tenant     | Exige e-mail ou telefone e `consentAt` (LGPD)                                                      |
| `StoreSettings`        | `store_settings`         | Tenant 1:1 | WhatsApp (E.164 sem `+`), endereço, horários, redes sociais                                        |
| `Plan`                 | `plans`                  | Plataforma | Limites `maxProducts`/`maxUsers` (nulo = ilimitado)                                                |
| `Subscription`         | `subscriptions`          | Tenant     | No máximo uma `TRIAL`/`ACTIVE` por loja; controle manual no MVP                                    |
| `AuditLog`             | `audit_logs`             | Ambos      | `tenantId` nulo = ação de plataforma; sobrevive à remoção do ator                                  |

`RefreshToken` (sessões) entra na Fase 2, junto com a autenticação.

## Estados

| Enum                 | Valores                                                                                                                      |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `TenantStatus`       | PENDING, ACTIVE, SUSPENDED, CANCELED                                                                                         |
| `StorefrontStatus`   | DRAFT, READY, PUBLISHED, UNPUBLISHED                                                                                         |
| `DomainStatus`       | PENDING, VERIFYING, ACTIVE, FAILED, SUSPENDED                                                                                |
| `ProductStatus`      | DRAFT, ACTIVE, UNAVAILABLE, ARCHIVED                                                                                         |
| `LeadStatus`         | NEW, CONTACTED, NEGOTIATING, CONVERTED, LOST                                                                                 |
| `UserStatus`         | INVITED, ACTIVE, BLOCKED                                                                                                     |
| `SubscriptionStatus` | TRIAL, ACTIVE, SUSPENDED, CANCELED                                                                                           |
| Auxiliares           | `PlatformRole`, `MembershipRole`, `DomainType`, `ProductCategory`, `ProductCondition`, `LeadSource`, `TemplateVersionStatus` |

Os mesmos enums existem em `@manager-showcase/shared/contracts` para os
frontends. `apps/api/src/database/enums-contract.spec.ts` falha se divergirem.

Cliques no WhatsApp não são `Lead` (regra da seção 13 do `.CLAUDE.md`); por isso
`LeadSource` não tem `WHATSAPP`. A contagem de cliques entra na Fase 4.

## Restrições no banco

Além de FKs e `@unique` do Prisma:

| Restrição                                                                                    | Garante                                                            |
| -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| FK composta `(productId, tenantId)`                                                          | Imagem, especificação e lead só apontam para produto da mesma loja |
| `tenant_domains_one_primary_per_tenant`                                                      | Um domínio principal por loja (índice parcial)                     |
| `subscriptions_one_current_per_tenant`                                                       | Uma assinatura vigente por loja (índice parcial)                   |
| `tenant_domains_hostname_lowercase`                                                          | Hostname minúsculo e sem porta                                     |
| `users_email_lowercase`, `tenants_slug_format`                                               | Normalização de e-mail e slug                                      |
| `tenant_themes_colors_hex`                                                                   | Cores válidas                                                      |
| `invite_tokens_role_matches_scope`                                                           | Convite de loja tem papel; convite de plataforma não               |
| `products_price_non_negative`, `products_year_range`, `product_images_position_non_negative` | Valores de catálogo coerentes                                      |
| `leads_has_contact`                                                                          | Lead com ao menos e-mail ou telefone                               |

O Prisma ignora índices parciais e CHECKs ao comparar schema e banco, então
`prisma migrate diff` continua vazio com eles aplicados.

## Exclusão

- Lojas não são apagadas no fluxo normal: passam a `CANCELED`. `audit_logs`
  bloqueia (`RESTRICT`) a exclusão física de um tenant com histórico.
- Produtos são arquivados (`ARCHIVED` + `archivedAt`); um lead bloqueia a
  exclusão física do produto ao qual está ligado.
- Remover um usuário mantém seus registros de auditoria (`actorUserId` vira nulo).

## Migrations e seed

```bash
pnpm prisma:migrate     # cria/aplica migrations em dev
pnpm prisma:deploy      # aplica migrations pendentes (CI/produção)
pnpm prisma:seed        # dados de demonstração (idempotente)
```

Restrições em SQL manual devem ser adicionadas com `prisma migrate dev --create-only`
e editadas antes de aplicar.

O seed cria 3 templates (v1), o plano `basic`, o Super Admin e duas lojas
completas (`volt-motos` com template `classic` e `eco-scooters` com `modern`),
cada uma com domínio de plataforma ativo, domínio próprio pendente, tema,
configurações, assinatura, admin, operador, 3 produtos e 2 leads. E-mails e
senha vêm de `SEED_*` no `.env`. O seed se recusa a rodar com
`NODE_ENV=production`.

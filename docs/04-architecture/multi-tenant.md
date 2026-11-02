# Estratégia multi-tenant

Banco e tabelas compartilhados; cada registro de loja carrega `tenantId`.
Princípios na seção 7 do [`.CLAUDE.md`](../../.CLAUDE.md).

## Camadas de proteção

| Camada                             | Onde                                                                            | Status                               |
| ---------------------------------- | ------------------------------------------------------------------------------- | ------------------------------------ |
| 1. Integridade no banco            | FKs compostas `(productId, tenantId)`, índices por tenant                       | Fase 1 ✅                            |
| 2. Resolução do tenant             | `StoreAccessGuard`: JWT + `Membership` (painéis) ou hostname validado (vitrine) | Painéis: Fase 2 ✅ · Vitrine: Fase 4 |
| 3. Escopo automático das consultas | Extensão do Prisma Client que injeta `tenantId` nos modelos da loja             | Fase 2 ✅                            |
| 4. Autorização por papel           | `@StoreAccess(...)` e `@PlatformAdmin()`; Super Admin com escopo explícito      | Fase 2 ✅                            |
| 5. Testes de isolamento            | e2e com as duas lojas do seed tentando acesso cruzado                           | Fase 2 ✅ (cresce a cada fase)       |
| 6. Row Level Security (opcional)   | Policies PostgreSQL com `current_setting('app.tenant_id')`                      | Avaliar após Fase 2                  |

## Modelos com escopo de tenant

Têm `tenantId` obrigatório e serão filtrados automaticamente:

`Membership`, `Storefront`, `TenantTheme`, `TenantDomain`, `Product`,
`ProductImage`, `ProductSpecification`, `Lead`, `StoreSettings`, `Subscription`.

Com `tenantId` opcional (plataforma ou loja): `InviteToken`, `AuditLog`.

Globais: `User`, `Tenant`, `Template`, `TemplateVersion`, `Plan`.

Índices dos modelos com escopo começam por `tenantId`, para que toda consulta
filtrada por loja use índice.

## De onde vem o tenant

O backend **nunca** usa `tenantId` recebido no corpo, na query ou em header
livre do cliente.

- **Painel do lojista:** o JWT identifica o usuário; o tenant ativo vem de uma
  `Membership` existente. Um usuário com várias lojas escolhe a loja, e a API
  confere o vínculo a cada requisição.
- **Master Admin:** o Super Admin opera sobre um tenant passado na rota
  (`/admin/tenants/:tenantId/...`), autorizado pelo `platformRole`, e toda ação
  gera `AuditLog`.
- **Vitrine pública:** o hostname da requisição é normalizado (minúsculas, sem
  porta) e buscado em `TenantDomain` com `status = ACTIVE`, tenant `ACTIVE` e
  storefront `PUBLISHED`. Hostname desconhecido retorna 404.

## Integridade entre tabelas

`Product` tem `@@unique([id, tenantId])`. Os filhos (`ProductImage`,
`ProductSpecification`, `Lead`) referenciam `(productId, tenantId)` juntos.
Assim, mesmo um bug que grave o `tenantId` errado num filho é rejeitado pelo
banco, porque o par não existe em `products`.

Em `Lead`, `productId` é opcional. Com ele nulo, o PostgreSQL não verifica a FK
composta (`MATCH SIMPLE`), e o lead fica ligado só à loja.

## Cache

Toda chave de cache que envolva dados de loja inclui o tenant (painéis) ou o
hostname (vitrine). Detalhado na Fase 4.

## Testes de isolamento

O seed mantém duas lojas completas (`volt-motos` e `eco-scooters`) com
usuários, produtos, leads, temas e domínios distintos. A partir da Fase 2, cada
rota autenticada ganha um teste e2e em que um usuário de uma loja tenta ler e
alterar dados da outra e recebe 403 ou 404.

Testes atuais: [`apps/api/test/isolation.e2e-spec.ts`](../../apps/api/test/isolation.e2e-spec.ts)
(listagem, leitura por id, alteração, troca de loja, parâmetros forjados,
cliente Prisma sem contexto). Com o escopo do Prisma desligado para `Product`
e `Lead`, 10 desses testes falham — os testes detectam vazamento de fato.

Rodar localmente (o banco de `E2E_DATABASE_URL` é apagado e recriado):

```bash
pnpm test:e2e
```

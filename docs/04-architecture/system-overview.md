# Visão geral do sistema

Monólito modular multi-tenant em um único monorepo Nx. Diretrizes de produto e
arquitetura em [`.CLAUDE.md`](../../.CLAUDE.md); fases em
[`mvp-roadmap.md`](../05-roadmap/mvp-roadmap.md).

## Componentes

| Projeto        | Caminho             | Tecnologia            | Porta dev | Papel                                  |
| -------------- | ------------------- | --------------------- | --------- | -------------------------------------- |
| `api`          | `apps/api`          | NestJS 11 + Prisma 7  | 3000      | API REST, regras de negócio, auth      |
| `master-admin` | `apps/master-admin` | Angular 22 (zoneless) | 4200      | Painel do Super Admin                  |
| `store-admin`  | `apps/store-admin`  | Angular 22 (zoneless) | 4300      | Painel do lojista                      |
| `storefront`   | `apps/storefront`   | Angular 22 SSR        | 4000      | Vitrines públicas, resolvidas por host |

Infra local (`docker-compose.yml`):

| Serviço    | Porta host  | Uso                                                                  |
| ---------- | ----------- | -------------------------------------------------------------------- |
| PostgreSQL | 5433        | Banco principal (5432 fica livre para um Postgres local)             |
| RustFS     | 9000 / 9001 | Storage S3-compatible / console (bucket criado pelo `storage-setup`) |
| Mailpit    | 1025 / 8025 | SMTP de teste / caixa de entrada web                                 |

## Fluxo de requisição

```text
Painéis (Angular) ──┐
Vitrine (SSR) ──────┼─ HTTP /api ─▶ NestJS ─▶ Prisma (adapter-pg) ─▶ PostgreSQL
                    │                  └────▶ S3 (RustFS)
```

A vitrine SSR repassa o hostname do visitante para a API, que identifica o
tenant pelo domínio ativo (Fase 4). Os painéis obtêm o tenant pelo contexto de
autenticação (Fase 2). O backend nunca confia em `tenantId` vindo do cliente.

## Estrutura da API

```text
apps/api/src/
├── app/app.module.ts        # composição dos módulos
├── config/env.schema.ts     # validação das variáveis de ambiente (zod)
├── database/                # PrismaService (global)
├── common/filters/          # formato padrão de erro
├── modules/health/          # GET /api/health (verifica o banco)
└── generated/prisma/        # client gerado — não versionado
```

Convenções já em vigor:

- Prefixo global `/api`; `ValidationPipe` global com `whitelist` e
  `forbidNonWhitelisted` — DTOs com class-validator.
- Erros sempre no formato `{ statusCode, error, message, path, timestamp }`;
  erros não tratados viram 500 sem detalhes internos e são logados.
- Logs estruturados com pino (`nestjs-pino`); `authorization` e `cookie`
  são mascarados.
- A API não sobe se o `.env` for inválido.
- O client Prisma é gerado em CommonJS (`moduleFormat = "cjs"`) para funcionar
  com o build webpack e o Jest; o target `api:prisma-generate` roda antes de
  `build`, `test` e `lint`.

## Fronteiras entre projetos

Regras do `@nx/enforce-module-boundaries` (`eslint.config.mjs`), por tag:

- `type:app` só depende de `type:lib`.
- `scope:api` → `scope:shared`.
- `scope:master-admin` / `scope:store-admin` → `scope:shared`, `scope:admin`.
- `scope:storefront` → `scope:shared`, `scope:storefront`.

Libs previstas: `libs/shared/contracts` (tipos e enums compartilhados),
`libs/shared/ui`, `libs/shared/auth`, `libs/storefront/templates`. Serão criadas
quando a primeira fase precisar delas.

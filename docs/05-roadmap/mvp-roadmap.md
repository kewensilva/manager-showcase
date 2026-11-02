# Roadmap do MVP

> Plano de desenvolvimento por fases. Atualize o status ao concluir cada fase.

| Fase                                       | Status       |
| ------------------------------------------ | ------------ |
| 0 — Fundação                               | Concluída    |
| 1 — Modelagem do banco                     | Concluída    |
| 2 — Autenticação, autorização e isolamento | Concluída    |
| 3 — Master Admin                           | Concluída    |
| 4 — Motor de vitrines (Storefront SSR)     | Concluída    |
| 5 — Store Admin                            | Concluída    |
| 6 — Domínios e publicação                  | Concluída    |
| 7 — Qualidade e prontidão para produção    | Em andamento |

## Contexto

O repositório `manager-showcase` contém apenas o `.CLAUDE.md`, que descreve um SaaS multi-tenant
(monólito modular NestJS + Prisma + PostgreSQL, três apps Angular, vitrine com SSR, multi-domínio).
Ainda não existe código nem git. Este plano transforma o roadmap da seção 18 em fases executáveis,
cada uma com entregáveis, docs a escrever antes dela e critério de "pronto".

Decisões tomadas:

- **Nx monorepo** único (frontends + API + libs compartilhadas).
- **JWT próprio** no NestJS: access token curto, refresh token em cookie httpOnly, convites por token.
- **Docs + código em paralelo**: cada fase começa escrevendo os docs técnicos que ela depende (seção 17).

Defaults assumidos (ajustáveis): pnpm, Node 22 LTS, Angular 20+ (standalone + signals), NestJS 11,
Prisma 6, PostgreSQL 16, RustFS como S3 local (o MinIO saiu do Docker Hub), Mailpit para e-mail local, Jest/Vitest + Playwright,
GitHub Actions para CI.

## Estrutura alvo

```text
manager-showcase/
├── apps/
│   ├── api/              # NestJS (módulos da seção 6)
│   ├── master-admin/     # Angular
│   ├── store-admin/      # Angular
│   └── storefront/       # Angular SSR
├── libs/
│   ├── shared/contracts/ # DTOs/tipos/enums compartilhados (estados da seção 11)
│   ├── shared/ui/        # componentes comuns dos painéis
│   ├── shared/auth/      # interceptors, guards de rota, serviço de sessão (front)
│   └── storefront/templates/  # template-a, template-b, template-c
├── prisma/               # schema.prisma, migrations, seed
├── docker/               # compose: postgres, storage S3, mailpit
├── docs/                 # árvore da seção 17
└── .CLAUDE.md
```

## Fases

### Fase 0 — Fundação

Docs: `04-architecture/system-overview.md`, `05-roadmap/mvp-roadmap.md` (cópia deste plano).

- `git init`, Nx workspace com pnpm; gerar `api` (@nx/nest), `master-admin`, `store-admin` (@nx/angular), `storefront` (Angular com SSR).
- `docker-compose.yml`: PostgreSQL, RustFS (S3), Mailpit.
- Prisma no `api` com `PrismaService` em `src/database/`; config via `@nestjs/config` + validação de env (zod/joi) em `src/config/`.
- `common/`: filtro global de exceções, `ValidationPipe` global (class-validator), interceptor de logging (pino).
- Lint, prettier, husky/lint-staged; CI rodando `nx affected -t lint test build`.
- **Pronto quando:** `docker compose up` + `nx serve` sobe os 4 apps e a API responde `/health`.

### Fase 1 — Modelagem do banco

Docs: `04-architecture/database-model.md`, `04-architecture/multi-tenant.md`.

- `schema.prisma` com as 17 entidades da seção 10 e enums da seção 11.
- Regras: `tenantId` + índices compostos em toda entidade de loja; `TenantDomain.hostname` único global; um único domínio `isPrimary` por tenant (índice parcial via SQL na migration); `Storefront` 1:1 com `Tenant` apontando para `TemplateVersion` fixa; soft delete/arquivamento para `Product`.
- Seed: 3 templates (v1), 1 plano, Super Admin, 2 lojas de demonstração (base do teste de isolamento).
- **Pronto quando:** `prisma migrate dev` + seed rodam limpos.

### Fase 2 — Autenticação, autorização e isolamento

Docs: `04-architecture/security.md`, `02-functional/user-permissions.md`.

- Módulos `auth`, `users`, `memberships`: login, refresh com rotação, logout, convite (`InviteToken` com hash + expiração), aceite de convite define senha (argon2).
- Roles: `SUPER_ADMIN` (global no `User`), `STORE_ADMIN` / `STORE_OPERATOR` (no `Membership`).
- **Contexto de tenant:** `StoreAccessGuard` resolve o tenant a partir do JWT + membership (nunca do body); disponibilizado via `AsyncLocalStorage` (nestjs-cls). Decorators `@StoreAccess()`, `@PlatformAdmin()`, `@CurrentUser()`, `@Public()`.
- Escopo automático: extensão do Prisma Client (`$extends`) que injeta `where: { tenantId }` nos modelos tenant-scoped; avaliar RLS como camada extra (opcional no MVP).
- Módulo `audit` com interceptor/serviço para ações administrativas.
- **Testes:** e2e (supertest) com as 2 lojas do seed provando que Loja A não lê/altera dados da Loja B. Esses testes rodam no CI desde já e crescem a cada fase.

### Fase 3 — Master Admin

Docs: `02-functional/master-admin.md`, `04-architecture/template-engine.md`.

- API: CRUD de `tenants` (estados PENDING→ACTIVE→SUSPENDED/CANCELED), `templates` (listagem/versões), `storefront` (associar template + versão), `TenantTheme` (cores, logo, banner, favicon via upload S3 com URL pré-assinada), `subscriptions` manuais, convite do proprietário, consulta de auditoria.
- Front `master-admin`: login, dashboard, lista/detalhe de lojas, wizard de cadastro seguindo o fluxo da seção 13 (dados → template → tema → domínio → convite), usuários, auditoria.
- **Pronto quando:** Super Admin cria uma loja do zero e o proprietário recebe o convite (Mailpit).

### Fase 4 — Motor de vitrines (Storefront SSR)

Docs: `04-architecture/multi-domain.md`, `02-functional/storefront.md`.

- API pública: `GET /public/storefront` resolve tenant pelo `Host` validado contra `TenantDomain` ACTIVE + tenant ACTIVE + storefront PUBLISHED; endpoints públicos de catálogo, detalhe, filtros e `POST /public/leads` (com rate limit via @nestjs/throttler e captcha simples/honeypot).
- `storefront`: servidor SSR (Express) repassa o host para a API; carrega config da loja e escolhe o componente do template pela `TemplateVersion`; aplica tema via CSS variables.
- 3 templates em `libs/storefront/templates` com o mesmo contrato de inputs (home, catálogo, detalhe, sobre/contato).
- SEO: `Meta`/`Title` por loja, canonical no domínio principal, `sitemap.xml` e `robots.txt` por host; link WhatsApp com contagem de clique separada de lead.
- Cache SSR com chave por hostname.
- Dev local: subdomínios via `*.localhost` (ex.: `lojaa.localhost:4000`).
- **Pronto quando:** as 2 lojas do seed abrem em hosts diferentes com templates/temas distintos.

### Fase 5 — Store Admin

Docs: `02-functional/store-admin.md`, `02-functional/user-flows.md`.

- API: `products` (DRAFT/ACTIVE/UNAVAILABLE/ARCHIVED), `product-images` (upload pré-assinado, ordenação, geração de variantes com sharp), `ProductSpecification`, `leads` (listagem, filtro, mudança de status), `store-settings`, usuários da loja (STORE_ADMIN convida OPERATOR).
- Front `store-admin`: aceite de convite, login, dashboard, CRUD de produtos com imagens drag-to-reorder, leads, configurações, usuários. Sem acesso a template/domínio/publicação.
- **Pronto quando:** fluxo "Cadastro de produto" da seção 13 fecha e o produto ativo aparece só na vitrine correta.

### Fase 6 — Domínios e publicação

Docs: `04-architecture/multi-domain.md` (complemento: SSL e infra).

- `domains`: subdomínio automático; domínio próprio com token TXT, verificação DNS (job agendado com `@nestjs/schedule`), estados PENDING→VERIFYING→ACTIVE/FAILED/SUSPENDED, domínio principal único.
- SSL: escolher na hora entre Caddy on-demand TLS (com endpoint `ask` validando o hostname na API) ou Cloudflare for SaaS — decisão registrada no doc.
- Publicação: checklist de requisitos (template, tema, domínio ativo, ≥1 produto ativo?) antes de READY→PUBLISHED; suspender tenant derruba a vitrine; tudo auditado.
- **Pronto quando:** domínio próprio de teste é validado e a vitrine publica/despublica corretamente.

### Fase 7 — Qualidade e prontidão para produção

Docs: `03-requirements/*` (requisitos e critérios de aceite), `01-product/*`.

- Suite completa de isolamento (seção 19) em CI; Playwright cobrindo os 3 fluxos principais.
- Lighthouse/SEO nas vitrines, otimização de imagens, headers de segurança (helmet), CORS por app.
- LGPD: consentimento no formulário de lead, retenção/remoção de dados de lead.
- Backups do Postgres (pg_dump agendado + teste de restore), logs estruturados, health checks, métricas básicas.
- Dockerfiles de produção por app e pipeline de deploy.

## Ordem de dependências

Fase 0 → 1 → 2 são sequenciais. Após a 2, as Fases 3 e 5 podem andar em paralelo (painéis independentes);
a 4 depende de templates/tema da 3; a 6 depende da 4. A 7 é contínua, mas fecha o MVP.

## Verificação (critério global do MVP)

- Checklist da seção 19 do `.CLAUDE.md` executado manualmente e via Playwright.
- Teste de isolamento prioritário: 2 lojas com domínios, templates, temas, produtos e usuários diferentes
  na mesma infra — e2e tentando acesso cruzado em toda rota autenticada e pública retorna 403/404.
- `nx run-many -t lint test build` e e2e verdes no CI.

## Fase 7 — feito

- Hospedagem definida: **Vercel + Supabase** ([`deploy.md`](../04-architecture/deploy.md)).
- SSL de domínios próprios pela API de domínios da Vercel.
- API e vitrine como funções serverless; configs `vercel.json` dos 4 apps.
- Jobs por rota protegida (Vercel Cron): domínios e retenção LGPD.
- Exclusão de lead a pedido do titular; retenção de leads e eventos.
- Headers de segurança na API e na vitrine; IP do visitante confiável entre
  SSR e API.
- Remoção do arquivo no storage ao excluir foto.

## Fase 7 — pendente

- Primeiro deploy real na Vercel e ajustes dos `vercel.json`.
- Testes Playwright nos três fluxos (os fluxos já têm e2e de API).
- Rate limit global (Redis/Upstash) e invalidação de cache entre instâncias.
- Imagens otimizadas (transformação do Supabase Storage).
- CSP na vitrine (nonce por requisição).
- Métricas e alertas (ex.: logs da Vercel + monitor de `/api/health`).

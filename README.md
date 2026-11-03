# Manager Showcase

SaaS multi-tenant de vitrines para lojas de motos e scooters elétricas.

- Visão de produto e arquitetura: [`.CLAUDE.md`](.CLAUDE.md)
- Arquitetura técnica: [`docs/04-architecture/system-overview.md`](docs/04-architecture/system-overview.md)
- Modelo de dados: [`docs/04-architecture/database-model.md`](docs/04-architecture/database-model.md)
- Master Admin: [`docs/02-functional/master-admin.md`](docs/02-functional/master-admin.md)
- Painel do lojista: [`docs/02-functional/store-admin.md`](docs/02-functional/store-admin.md) · fluxos: [`docs/02-functional/user-flows.md`](docs/02-functional/user-flows.md)
- Vitrine e multi-domínio: [`docs/02-functional/storefront.md`](docs/02-functional/storefront.md), [`docs/04-architecture/multi-domain.md`](docs/04-architecture/multi-domain.md)
- Segurança e permissões: [`docs/04-architecture/security.md`](docs/04-architecture/security.md), [`docs/02-functional/user-permissions.md`](docs/02-functional/user-permissions.md)
- Deploy de baixo custo (VPS + Cloudflare R2, recomendado): [`docs/04-architecture/deploy-vps.md`](docs/04-architecture/deploy-vps.md)
- Deploy serverless (Vercel + Supabase): [`docs/04-architecture/deploy.md`](docs/04-architecture/deploy.md)
- Roadmap: [`docs/05-roadmap/mvp-roadmap.md`](docs/05-roadmap/mvp-roadmap.md)

## Requisitos

- Node.js 22+ e pnpm 12+
- Docker com Compose

## Primeiros passos

```bash
pnpm install
cp .env.example .env
pnpm infra:up          # PostgreSQL (5433), RustFS S3 (9000/9001), Mailpit (8025)
pnpm prisma:deploy     # aplica as migrations
pnpm prisma:seed       # Super Admin e duas lojas de demonstração
pnpm dev               # api, master-admin, store-admin e storefront
```

| App          | URL                                                                   |
| ------------ | --------------------------------------------------------------------- |
| API          | http://localhost:3000/api/health                                      |
| Master Admin | http://localhost:4200                                                 |
| Store Admin  | http://localhost:4300                                                 |
| Vitrines     | http://volt-motos.localhost:4000 · http://eco-scooters.localhost:4000 |

### Sem Docker (demonstrações)

Com o Postgres embutido do Prisma (`pnpm prisma dev --name dev --detach`) e,
no `.env`:

- `STORAGE_DRIVER=local`: logos e fotos são gravados em `tmp/storage` e
  servidos pela própria API (`/api/dev-storage/...`), com o mesmo fluxo de
  upload pré-assinado do S3;
- `MAIL_OUTBOX_DIR=<pasta>`: os e-mails (convites) viram arquivos JSON nessa
  pasta em vez de ir para o Mailpit.

Os dois modos são recusados com `NODE_ENV=production`. Roteiro de
apresentação: [docs/06-demo/roteiro-apresentacao.md](docs/06-demo/roteiro-apresentacao.md).

## Comandos úteis

```bash
pnpm nx serve api                 # só a API
pnpm nx run-many -t lint test build
pnpm prisma:migrate               # cria/aplica migrations
pnpm prisma:studio
pnpm nx graph                     # grafo de dependências
```

## Testes de ponta a ponta

```bash
pnpm test:e2e                     # e2e da API
pnpm test:browser                 # Playwright: os 3 fluxos no navegador
```

Os dois **apagam e recriam** o banco de `E2E_DATABASE_URL` (por padrão o
`showcase_e2e` do docker-compose). Sem Docker, use o Postgres embutido do
Prisma e passe a URL TCP que ele mostrar:

```bash
pnpm prisma dev --name e2e --detach
E2E_DATABASE_URL='postgres://postgres:postgres@localhost:<porta>/template1?sslmode=disable' pnpm test:browser
```

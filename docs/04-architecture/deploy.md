# Deploy: Vercel + Supabase

> Para a fase inicial, a hospedagem recomendada é a VPS com Cloudflare R2
> ([`deploy-vps.md`](deploy-vps.md)): o plano grátis da Vercel não permite uso
> comercial e o Supabase grátis não tem backups.

> **Status:** configurado no código, **ainda não testado na Vercel**. As
> funções serverless foram exercitadas localmente (mesmo `handler`), mas o
> primeiro deploy pode exigir ajustes nos `vercel.json`.

## Demonstração no ar (Vercel Hobby + Neon + Cloudflare R2)

Montada sem domínio próprio, só para demonstrar:

| Peça           | URL                                      |
| -------------- | ---------------------------------------- |
| Master Admin   | https://showcase-demo-admin.vercel.app   |
| Painel da loja | https://showcase-demo-painel.vercel.app  |
| API            | https://showcase-demo-api.vercel.app/api |
| Vitrines       | https://<slug>-showcase.vercel.app       |

- Banco no **Neon** (São Paulo) e fotos no **Cloudflare R2** (URL pública
  `r2.dev`). Credenciais e senhas ficam em `deploy/vercel/.env` (fora do git).
- Sem domínio, cada loja ganha um alias `*.vercel.app` no projeto da vitrine,
  marcado como domínio principal no banco. **Loja criada durante a demo:**
  depois de publicá-la, rode `deploy/vercel/add-store-domain.sh <slug>`.
- `PLATFORM_BASE_DOMAIN=vitrine.demo` é só um marcador: os subdomínios gerados
  não resolvem (até a troca para o domínio próprio, abaixo).

### Domínio próprio: gestormoov.com.br

Os endereços já estão adicionados aos projetos na Vercel. O DNS fica no
próprio registro.br: a troca para `ns1/ns2.vercel-dns.com` é recusada lá
("Pesquisa recusada"), porque o registro.br exige que os servidores novos já
respondam e a Vercel só cria a zona depois da delegação. Registros a criar na
zona do registro.br:

| Tipo  | Nome                                  | Valor                  |
| ----- | ------------------------------------- | ---------------------- |
| A     | (vazio, o próprio domínio)            | `216.198.79.1`         |
| CNAME | `www`, `painel`, `admin`, `api`       | `cname.vercel-dns.com` |
| CNAME | `*` (ou um por loja: `volt-motos`...) | `cname.vercel-dns.com` |

Depois que resolverem, rode `deploy/vercel/use-domain.sh`.

| Endereço                  | Projeto na Vercel                     |
| ------------------------- | ------------------------------------- |
| gestormoov.com.br (e www) | `gestormoov-site` (pasta `portfolio`) |
| painel.gestormoov.com.br  | `showcase-demo-painel`                |
| admin.gestormoov.com.br   | `showcase-demo-admin`                 |
| api.gestormoov.com.br     | `showcase-demo-api`                   |
| <slug>.gestormoov.com.br  | `showcase-demo-vitrine` (um por loja) |

O script troca as URLs da API, faz de `<slug>.gestormoov.com.br` o endereço
principal de cada loja e publica a API de novo. Os `*.vercel.app` continuam
funcionando. Sem os servidores da Vercel não há certificado curinga: cada loja
nova precisa entrar no projeto da vitrine com
`deploy/vercel/add-store-domain.sh <slug>` (o CNAME `*` já cobre o DNS). E-mail no domínio (Resend) pede
registros MX/TXT, criados na zona do registro.br.

### Domínios próprios dos clientes

A API da demo já tem `VERCEL_STOREFRONT_PROJECT_ID`, `VERCEL_TEAM_ID` e
`STOREFRONT_APEX_IP`. Falta a credencial, criada em
https://vercel.com/account/tokens (escopo: o time dos projetos). Grave sem
deixar o valor em arquivo ou histórico, e publique a API de novo:

```bash
npx -y vercel@65.11.0 env add VERCEL_TOKEN production --sensitive --project showcase-demo-api
```

O token dá acesso ao time inteiro na Vercel; ponha validade e renove antes de
vencer. O passo a passo do cliente está em
[`multi-domain.md`](multi-domain.md#domínio-próprio). Para uso comercial, o
plano Hobby não serve: passe o time para o Pro ou use a VPS
([`deploy-vps.md`](deploy-vps.md)).

- Sem SMTP: convites por e-mail não são enviados.
- Deploy pelo CLI, a partir da raiz: `vercel link --yes --project <projeto>` e
  `vercel deploy --prod` (o `.vercelignore` deixa segredos e builds de fora).
- No Hobby o cron roda uma vez por dia (`apps/api/vercel.json`).

## Visão geral

| Peça                   | Onde                      | Projeto/serviço                              |
| ---------------------- | ------------------------- | -------------------------------------------- |
| API (NestJS)           | Vercel, função Node       | projeto `api` (`apps/api`)                   |
| Vitrines (Angular SSR) | Vercel, função Node + CDN | projeto `storefront` (`apps/storefront`)     |
| Master Admin           | Vercel, estático          | projeto `master-admin` (`apps/master-admin`) |
| Painel do lojista      | Vercel, estático          | projeto `store-admin` (`apps/store-admin`)   |
| PostgreSQL             | Supabase                  | banco do projeto (backups diários inclusos)  |
| Imagens                | Supabase Storage (S3)     | bucket público `showcase`                    |
| E-mail                 | SMTP externo              | ex.: Resend, Postmark, SES                   |

```text
admin.plataforma.com.br ──▶ master-admin (estático) ──/api/*──▶ api
loja.plataforma.com.br  ──▶ store-admin  (estático) ──/api/*──▶ api
*.plataforma.com.br     ──▶ storefront   (SSR) ───────────────▶ api ──▶ Supabase
www.lojadocliente.com.br ─┘ (domínio próprio, SSL da Vercel)
```

Os painéis repassam `/api/*` à API por _rewrite_ da Vercel: para o navegador
é a mesma origem, então o cookie de sessão (`SameSite=Strict`) funciona sem
CORS.

## Criar os projetos na Vercel

Para cada app, um projeto apontando para este repositório:

1. **Root Directory**: `apps/<app>` (ex.: `apps/api`).
2. Ativar **Include files outside the Root Directory in the Build Step**
   (o monorepo é instalado e compilado a partir da raiz).
3. Framework: **Other**. Instalação e build vêm de `apps/<app>/vercel.json`.
4. Nos painéis, trocar `API_HOST` em `apps/{master-admin,store-admin}/vercel.json`
   pelo domínio da API (ex.: `api.plataforma.com.br`).

### API (`apps/api/vercel.json`)

- Build: `nx build-serverless api` gera `dist/apps/api-serverless/main.js`
  (`src/serverless.ts`), copiado para `apps/api/build`; `api/index.js` o
  exporta como função. Todas as rotas são reescritas para ela.
- Migrations: rodam no build **só em produção** (`VERCEL_ENV=production`),
  com `DIRECT_URL`.
- Cron: `GET /api/internal/jobs/run` a cada 10 min (Vercel envia
  `Authorization: Bearer $CRON_SECRET`). **No plano Hobby a Vercel só permite
  cron diário** — no Pro, o agendamento de 10 min vale.

### Vitrines (`apps/storefront/vercel.json`)

- Arquivos estáticos (`dist/browser`) saem pela CDN; o resto cai na função
  `api/ssr.mjs`, que reexporta o `reqHandler` do `server.ts`.
- Domínios: adicionar `*.plataforma.com.br` ao projeto (exige o DNS do domínio
  na Vercel para o curinga) e anotar o **ID do projeto** em
  `VERCEL_STOREFRONT_PROJECT_ID` da API. Domínios próprios são adicionados
  pela própria API quando verificados.

## Supabase

| Uso                | Variável                          | Valor                                                         |
| ------------------ | --------------------------------- | ------------------------------------------------------------- |
| Aplicação          | `DATABASE_URL`                    | _Transaction pooler_ (porta **6543**), com `sslmode=require`  |
| Migrations         | `DIRECT_URL`                      | Conexão direta (porta **5432**)                               |
| Pool por instância | `DATABASE_POOL_MAX`               | `2` em serverless                                             |
| Storage            | `S3_ENDPOINT`                     | `https://<ref>.supabase.co/storage/v1/s3`                     |
|                    | `S3_REGION`                       | região do projeto (ex.: `sa-east-1`)                          |
|                    | `S3_ACCESS_KEY` / `S3_SECRET_KEY` | chaves S3 do Storage (Settings › Storage)                     |
|                    | `S3_BUCKET`                       | `showcase` (bucket **público**)                               |
|                    | `S3_PUBLIC_URL`                   | `https://<ref>.supabase.co/storage/v1/object/public/showcase` |
|                    | `S3_FORCE_PATH_STYLE`             | `true`                                                        |

O bucket precisa de CORS liberando `PUT` a partir dos domínios dos painéis
(upload direto pelo navegador).

Backups: o Supabase faz backup diário (e PITR nos planos pagos). Restaurar
para um projeto novo e conferir `/api/health` é o teste de recuperação.

## Variáveis de ambiente

**API** (além das de banco e storage acima):

| Variável                                                            | Valor em produção                                          |
| ------------------------------------------------------------------- | ---------------------------------------------------------- |
| `NODE_ENV`                                                          | `production`                                               |
| `JWT_ACCESS_SECRET`                                                 | aleatório, ≥ 32 caracteres                                 |
| `CRON_SECRET`                                                       | aleatório, ≥ 16 caracteres (o mesmo configurado na Vercel) |
| `INTERNAL_API_SECRET`                                               | aleatório, ≥ 32 caracteres (o mesmo na vitrine)            |
| `JOBS_CRON`                                                         | `off` (o Vercel Cron dispara os jobs)                      |
| `TRUST_PROXY`                                                       | `true` (atrás da borda da Vercel)                          |
| `PLATFORM_BASE_DOMAIN`                                              | ex.: `plataforma.com.br`                                   |
| `STOREFRONT_ORIGIN_SCHEME` / `STOREFRONT_ORIGIN_PORT`               | `https` / vazio                                            |
| `STOREFRONT_CNAME_TARGET`                                           | `cname.vercel-dns.com`                                     |
| `VERCEL_TOKEN`, `VERCEL_STOREFRONT_PROJECT_ID`, `VERCEL_TEAM_ID`    | token com acesso ao projeto da vitrine                     |
| `MASTER_ADMIN_URL` / `STORE_ADMIN_URL`                              | URLs públicas dos painéis (links de convite)               |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `MAIL_FROM` | provedor de e-mail                                         |
| `LOG_LEVEL`                                                         | `info`                                                     |

**Vitrine:** `API_INTERNAL_URL` (`https://api.plataforma.com.br/api`),
`INTERNAL_API_SECRET` (igual ao da API), `TRUST_PROXY=true`.

## Limitações conhecidas em serverless

- **Rate limit em memória:** cada instância conta separadamente. Para um
  limite global, trocar o storage do `@nestjs/throttler` por Redis (ex.:
  Upstash).
- **Cache da resolução de loja** (30 s) também é por instância; após suspender
  ou despublicar, instâncias antigas podem servir a vitrine por até 30 s.
- **Cold start:** a primeira requisição de uma instância inicializa o Nest
  (~1–2 s).

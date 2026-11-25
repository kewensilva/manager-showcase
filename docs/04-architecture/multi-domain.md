# Multi-domínio: como uma requisição chega à loja certa

Diretrizes na seção 8 do [`.CLAUDE.md`](../../.CLAUDE.md). Gestão de
domínios e publicação pelo Super Admin em
[`master-admin.md`](../02-functional/master-admin.md).

## Fluxo

```text
Visitante ──▶ https://volt-motos.plataforma.com.br/veiculos
                │  (DNS wildcard / domínio próprio → servidor da vitrine)
                ▼
        apps/storefront  server.ts (Express)
          1. normaliza o Host (minúsculas, sem porta)
          2. resolve a loja: GET {API_INTERNAL_URL}/public/storefront
             com x-storefront-host  (cache 30 s; 10 s para "não existe")
          3. host sem vitrine publicada → 404 "Loja não encontrada"
          4. renderiza o Angular com { storefront, host, apiUrl, clientIp }
                │
                ▼
        Angular SSR  — template da loja + dados via /api/public/*
                │       (no servidor: direto à API interna)
                ▼
        NestJS  PublicStorefrontGuard
          hostname → TenantDomain ACTIVE → Tenant ACTIVE → Storefront PUBLISHED
          → define o tenant da requisição → consultas com escopo da loja
```

No navegador, `/api/public/*` é relativo ao domínio da própria loja; o
`server.ts` repassa à API com o hostname validado. Os painéis usam `/api/*`
no domínio da plataforma.

## Regras de resolução

Uma vitrine só é servida quando **todas** valem:

| Condição                                              | Caso contrário                             |
| ----------------------------------------------------- | ------------------------------------------ |
| Hostname é válido e existe em `TenantDomain`          | 404                                        |
| `TenantDomain.status = ACTIVE`                        | 404 (ex.: domínio próprio ainda pendente)  |
| `Tenant.status = ACTIVE`                              | 404 (loja suspensa, pendente ou cancelada) |
| `Storefront.status = PUBLISHED` com template definido | 404                                        |

`hostname` é único na plataforma e sempre minúsculo, sem porta (CHECK no
banco); `normalizeHostname` (`@manager-showcase/shared/contracts`) é a mesma
função na API e no `server.ts`.

## Segurança

- **Host forjado.** O Angular SSR aceita qualquer host
  (`allowedHosts: ['*']`) porque domínios próprios não são conhecidos no build.
  A proteção é feita antes: só hostnames resolvidos pela API chegam à
  renderização, e o servidor nunca monta URLs a partir do Host — as chamadas
  usam `API_INTERNAL_URL` (`ServerApiBackend`). Isso elimina SSRF.
- **Cabeçalho `x-storefront-host` forjado** direto na API só dá acesso a dados
  públicos de vitrines já publicadas — o mesmo que qualquer visitante vê.
- **IP do visitante.** O `server.ts` repassa `X-Forwarded-For`; a API só o
  aceita de origens em `TRUST_PROXY` (padrão `loopback`). Sem isso, todos os
  visitantes dividiriam o limite de requisições do servidor SSR.
- **Isolamento.** Depois do guard, o serviço público usa o
  `TenantPrismaService`: nenhuma consulta escapa da loja do hostname. Testes:
  [`apps/api/test/public.e2e-spec.ts`](../../apps/api/test/public.e2e-spec.ts).

## Cache

| Camada                          | Chave                                 | Tempo                                             |
| ------------------------------- | ------------------------------------- | ------------------------------------------------- |
| `server.ts` (resolução da loja) | hostname                              | 30 s (10 s para "não existe")                     |
| API pública (`Cache-Control`)   | URL + `Vary: X-Storefront-Host, Host` | 60 s + `stale-while-revalidate` 300 s             |
| HTML do SSR                     | `Vary: Host`                          | sem cache explícito (decidir com o CDN na Fase 7) |
| Hidratação                      | cache de transferência do Angular     | respostas do SSR reaproveitadas no navegador      |

Consequência: suspender, despublicar ou remover um domínio pode levar até
~30 s para refletir em cada instância do servidor da vitrine (a API em si
responde na hora). Aceitável para o MVP. Uma invalidação ativa exigiria avisar
todas as instâncias (ex.: Redis pub/sub) — fica para quando houver Redis.

## Domínio próprio

1. No Master Admin, em **Lojas → a loja → Domínio próprio**, o Super Admin
   cadastra o endereço (ex.: `www.voltmotos.com.br`). Ele entra como `PENDING`
   com um token aleatório. Para atender com e sem `www`, cadastre os dois.
2. O dono do domínio cria dois registros no DNS dele. A tela mostra os valores
   prontos e tem o botão **Copiar instruções para o cliente**:

   | Endereço               | Tipo  | Nome (na zona `voltmotos.com.br`) | Valor                     |
   | ---------------------- | ----- | --------------------------------- | ------------------------- |
   | `www.voltmotos.com.br` | TXT   | `_showcase-verify.www`            | `showcase-verify=<token>` |
   | `www.voltmotos.com.br` | CNAME | `www`                             | `STOREFRONT_CNAME_TARGET` |
   | `voltmotos.com.br`     | TXT   | `_showcase-verify`                | `showcase-verify=<token>` |
   | `voltmotos.com.br`     | A     | `@` (em branco)                   | `STOREFRONT_APEX_IP`      |

3. **Verificar agora** confere o TXT e ativa o endereço na hospedagem. Há
   também a verificação automática (`JOBS_CRON` no processo ou Vercel Cron em
   `/api/internal/jobs/run`, uma vez por dia no plano Hobby) durante 72 horas
   (`DOMAIN_VERIFICATION_WINDOW_HOURS`) após o cadastro.
4. Tudo certo → `ACTIVE`. Senão → `FAILED` com o que falta: TXT ausente ou
   diferente, DNS ainda não apontando, verificação extra pedida pela Vercel ou
   hospedagem sem credencial.
5. Domínio ativo pode virar o **principal** (URL canônica, sitemap). Só um por
   loja (índice parcial no banco). O principal não pode ser removido; o
   subdomínio da plataforma não pode ser removido nem verificado.

Regras: o hostname é normalizado (minúsculas, sem protocolo, caminho ou
porta), precisa ter ao menos um ponto, não pode ser subdomínio da plataforma e
é único entre todas as lojas.

Toda ação é auditada (`domain.add`, `domain.verify.success`,
`domain.verify.failure`, `domain.primary.update`, `domain.remove`); as do job
ficam sem autor e só são registradas quando o status muda.

## SSL

Hospedagem na **Vercel** (ver [`deploy.md`](deploy.md)): ao adicionar um
domínio ao projeto da vitrine, a Vercel emite e renova o certificado.

- `SslProvisioner` (`apps/api/src/modules/domains/ssl-provisioner.ts`) é a
  interface. Com `VERCEL_TOKEN` e `VERCEL_STOREFRONT_PROJECT_ID`, a API usa o
  `VercelSslProvisioner`: adiciona o domínio ao projeto quando o TXT confere,
  só o marca `ACTIVE` quando a Vercel o aceitou **e** o DNS já aponta para ela,
  e o remove quando o domínio é excluído.
- Sem essas variáveis: se `STOREFRONT_CNAME_TARGET` é da Vercel, a ativação é
  recusada (o endereço não abriria); senão (desenvolvimento, VPS) usa o
  `NoopSslProvisioner`, que só registra no log.
- O CNAME dos domínios próprios aponta para `cname.vercel-dns.com`
  (`STOREFRONT_CNAME_TARGET`) e o domínio raiz usa A `216.198.79.1`
  (`STOREFRONT_APEX_IP`).
- Na VPS ([`deploy-vps.md`](deploy-vps.md)) o SSL é do Caddy, sob demanda: antes
  de emitir, ele consulta `GET /api/internal/domains/allowed?domain=…` (200 só
  para vitrines publicadas). Lá não há `VERCEL_TOKEN`, então a API usa o
  `NoopSslProvisioner` e o CNAME aponta para `vitrines.<domínio>`.

Subdomínios da plataforma usam o domínio curinga `*.PLATFORM_BASE_DOMAIN` no
projeto da vitrine.

## Publicação

A vitrine só é servida quando o Super Admin a publica. O checklist
(`GET /admin/tenants/:id/publication`) tem itens obrigatórios — loja ativa,
template escolhido, domínio principal ativo, algum contato (WhatsApp,
telefone ou e-mail) — e recomendados — ao menos um veículo ativo, logotipo.
Publicar com obrigatório faltando é recusado com a lista do que falta.
Despublicar tira a vitrine do ar em todos os domínios.

## Desenvolvimento local

Navegadores resolvem `*.localhost` para 127.0.0.1, então cada loja do seed
abre em seu subdomínio:

- http://volt-motos.localhost:4000 (template Clássico)
- http://eco-scooters.localhost:4000 (template Moderno)

O dev-server do storefront aceita `.localhost` (`allowedHosts`) e as URLs
canônicas usam `STOREFRONT_ORIGIN_SCHEME`/`STOREFRONT_ORIGIN_PORT`
(`http` e `4000` em dev; `https` e sem porta em produção).

## Variáveis

| Onde       | Variável                                              | Uso                                                      |
| ---------- | ----------------------------------------------------- | -------------------------------------------------------- |
| storefront | `API_INTERNAL_URL`                                    | API na rede interna (padrão `http://localhost:3000/api`) |
| storefront | `TRUST_PROXY`                                         | De quem o Express aceita `X-Forwarded-*`                 |
| storefront | `STORE_CACHE_TTL_MS`                                  | Cache da resolução hostname → loja                       |
| API        | `TRUST_PROXY`                                         | De quem a API aceita `X-Forwarded-For`                   |
| API        | `STOREFRONT_ORIGIN_SCHEME` / `STOREFRONT_ORIGIN_PORT` | URL canônica das vitrines                                |
| API        | `PLATFORM_BASE_DOMAIN`                                | Sufixo dos subdomínios de loja                           |
| API        | `STOREFRONT_CNAME_TARGET`                             | Destino do CNAME de domínios próprios                    |
| API        | `STOREFRONT_APEX_IP`                                  | IP do registro A para domínio raiz                       |
| API        | `VERCEL_TOKEN` / `VERCEL_STOREFRONT_PROJECT_ID`       | Adiciona o domínio próprio à vitrine na Vercel           |
| API        | `JOBS_CRON`                                           | Agenda dos jobs no processo (`off` em serverless)        |
| API        | `DOMAIN_VERIFICATION_WINDOW_HOURS`                    | Por quanto tempo um domínio pendente é reverificado      |

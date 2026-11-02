# Multi-domínio: como uma requisição chega à loja certa

Diretrizes na seção 8 do [`.CLAUDE.md`](../../.CLAUDE.md). A verificação de
domínio próprio e o SSL entram na Fase 6.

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

Consequência: suspender ou despublicar uma loja pode levar até ~30 s para
refletir na vitrine. Aceitável para o MVP; a Fase 6 pode invalidar o cache ao
publicar/suspender.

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

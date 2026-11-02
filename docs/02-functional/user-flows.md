# Fluxos principais

Os três fluxos da seção 13 do [`.CLAUDE.md`](../../.CLAUDE.md), como estão
implementados. Cada um tem teste e2e de ponta a ponta na API e um teste de
navegador (Playwright) em
[`apps/e2e/src/flows.spec.ts`](../../apps/e2e/src/flows.spec.ts), que roda os
três em sequência: a loja criada no fluxo 1 recebe o veículo do fluxo 2, que
recebe o lead do fluxo 3.

```bash
pnpm test:browser   # sobe API, painéis e vitrine contra E2E_DATABASE_URL
```

Nos testes de navegador, os e-mails de convite são gravados em
`apps/e2e/.outbox` (`MAIL_OUTBOX_DIR`), de onde o teste lê o link.

## 1. Cadastro e publicação de loja

| Passo                                  | Onde                            | Implementação                                                                    |
| -------------------------------------- | ------------------------------- | -------------------------------------------------------------------------------- |
| 1–2. Cadastrar loja e dados comerciais | Master Admin › Nova loja        | `POST /admin/tenants`, `PUT /admin/tenants/:id/settings`                         |
| 3. Selecionar template                 | Wizard › Template               | `PUT /admin/tenants/:id/storefront`                                              |
| 4. Identidade visual                   | Wizard › Identidade visual      | `PUT /admin/tenants/:id/theme` (+ upload pré-assinado)                           |
| 5. Subdomínio                          | automático ao criar             | `<slug>.<PLATFORM_BASE_DOMAIN>`, ativo e principal                               |
| 5. Domínio próprio                     | Loja › Visão geral › Domínios   | `POST /admin/tenants/:id/domains` → TXT/CNAME → verificação manual ou automática |
| 6. Convidar proprietário               | Wizard › Convite                | `POST /admin/tenants/:id/invites` → e-mail → `/convite` no painel do lojista     |
| 7–8. Validar e publicar                | Loja › Visão geral › Publicação | checklist `GET /admin/tenants/:id/publication` → `POST …/storefront/publish`     |

Testes: `apps/api/test/admin.e2e-spec.ts` › "fluxo de cadastro de loja" e
`apps/api/test/domains.e2e-spec.ts` (domínio próprio e publicação).

## 2. Cadastro de produto

| Passo                     | Onde                    | Implementação                                                |
| ------------------------- | ----------------------- | ------------------------------------------------------------ |
| 1. Acessar o painel       | Store Admin › login     | sessão com loja ativa                                        |
| 2. Dados e especificações | Veículos › Novo veículo | `POST /store/products`                                       |
| 3. Enviar imagens         | Veículo › Fotos         | presign → PUT no storage → `POST /store/products/:id/images` |
| 4. Salvar como rascunho   | Salvar rascunho         | status `DRAFT` (não aparece na vitrine)                      |
| 5. Ativar                 | Publicar na vitrine     | `PATCH /store/products/:id/status` → `ACTIVE`                |
| 6. Aparece na vitrine     | vitrine da loja         | `GET /api/public/products/:slug` só na loja dona             |

Teste: `apps/api/test/store.e2e-spec.ts` › "produtos (fluxo da seção 13)".

## 3. Recebimento de lead

| Passo                                   | Onde                        | Implementação                                                           |
| --------------------------------------- | --------------------------- | ----------------------------------------------------------------------- |
| 1. Visitante consulta um veículo        | vitrine › `/veiculos/:slug` | SSR por hostname                                                        |
| 2. Preenche o formulário                | formulário com aceite LGPD  | `POST /api/public/leads`                                                |
| 3. Lead registrado no tenant da vitrine | API pública                 | loja resolvida pelo hostname; produto só vinculado se for da mesma loja |
| 4. Loja consulta e atualiza             | Store Admin › Contatos      | `GET /store/leads`, `PATCH /store/leads/:id/status`                     |
| 5. WhatsApp                             | botões na vitrine           | abre `wa.me`; clique vira `StorefrontEvent`, nunca lead                 |

Testes: `apps/api/test/public.e2e-spec.ts` › "leads e WhatsApp" e
`apps/api/test/store.e2e-spec.ts` › "leads".

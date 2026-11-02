# Master Admin

Painel do Super Admin (`apps/master-admin`, porta 4200). Rotas de API em
`/api/admin/*`, todas protegidas por `@PlatformAdmin()`.

## Telas

| Tela              | Rota               | O que faz                                                                                   |
| ----------------- | ------------------ | ------------------------------------------------------------------------------------------- |
| Login             | `/login`           | Só aceita contas com `platformRole = SUPER_ADMIN`                                           |
| Aceite de convite | `/convite#token=…` | Novo Super Admin define nome e senha                                                        |
| Dashboard         | `/dashboard`       | Lojas por status, vitrines publicadas, produtos ativos, leads em 30 dias, atividade recente |
| Lojas             | `/lojas`           | Lista com busca (nome, slug, domínio), filtro de status e paginação                         |
| Nova loja         | `/lojas/nova`      | Wizard do fluxo de cadastro (abaixo)                                                        |
| Loja              | `/lojas/:id`       | Abas: visão geral, vitrine, comercial, assinatura, equipe, atividade                        |
| Usuários          | `/usuarios`        | Busca, bloqueio/reativação, convite de novo Super Admin                                     |
| Auditoria         | `/auditoria`       | Histórico com filtro por ação e detalhes (IP, dados enviados)                               |

## Fluxo de cadastro de loja

Segue a seção 13 do `.CLAUDE.md`. Cada passo salva sozinho, então o wizard
pode ser abandonado e retomado pela página da loja.

1. **Dados da loja** — nome, slug (sugerido a partir do nome, imutável),
   razão social, CNPJ/CPF. Cria a loja em `PENDING`, a vitrine em `DRAFT`, o
   tema e as configurações iniciais e o domínio `<slug>.<PLATFORM_BASE_DOMAIN>`
   como principal e ativo.
2. **Informações comerciais** — WhatsApp, telefone, e-mail, endereço, "sobre".
3. **Template** — um dos três templates (versão ativa mais recente) e SEO.
4. **Identidade visual** — nome exibido, cores (com prévia), logotipo, banner e
   favicon.
5. **Convite do proprietário** — e-mail com link para o painel do lojista
   (`STORE_ADMIN_URL/convite#token=…`). Pode ser pulado.

Depois do wizard, na página da loja (aba "Visão geral"):

6. **Domínio próprio** (opcional) — cadastrar, configurar TXT e CNAME no
   provedor de DNS da loja, verificar e, se quiser, torná-lo principal.
7. **Validar** — o painel "Publicação da vitrine" mostra o checklist.
8. **Publicar** — liberado quando os itens obrigatórios estão ok. Detalhes em
   [`multi-domain.md`](../04-architecture/multi-domain.md).

## Regras

- **Slug:** letras minúsculas, números e hífens, de 3 a 63 caracteres. Nomes
  reservados (`www`, `api`, `admin`, `app`, `static`…) são recusados.
- **Status da loja:** `PENDING → ACTIVE | CANCELED`, `ACTIVE ⇄ SUSPENDED`,
  qualquer → `CANCELED`. Cancelamento é definitivo.
- **Template:** só versões `ACTIVE` de templates ativos podem ser escolhidas;
  uma versão descontinuada pode ser mantida pela loja que já a usa. Trocar de
  template não altera produtos nem dados comerciais.
- **Imagens do tema:** o navegador envia direto ao storage por URL
  pré-assinada (5 min). A API só aceita chaves com o prefixo
  `tenants/<id da loja>/`, então uma loja não pode apontar para arquivos de outra.
- **Assinatura:** controle manual (sem gateway). Definir uma nova assinatura
  encerra a vigente (`CANCELED` + data de fim).
- **Equipe:** convite revoga convites pendentes anteriores do mesmo e-mail;
  remover um membro corta o acesso na hora (o guard confere o vínculo a cada
  requisição).
- **Usuários:** o Super Admin não pode bloquear a si mesmo. Bloquear encerra
  todas as sessões do usuário.

## Auditoria

Toda alteração gera `AuditLog` com autor, loja, IP e user agent:
`tenant.create`, `tenant.update`, `tenant.status.update`,
`storefront.template.update`, `theme.update`, `settings.update`,
`subscription.update`, `invite.create`, `invite.accept`, `invite.revoke`,
`membership.remove`, `user.status.update`. Para as ações de configuração, o
corpo enviado vai em `metadata`.

## Rotas da API

| Método e rota                                        | Uso                                      |
| ---------------------------------------------------- | ---------------------------------------- |
| `GET /admin/dashboard`                               | Indicadores                              |
| `GET /admin/templates` · `GET /admin/plans`          | Catálogos                                |
| `GET/POST /admin/tenants`                            | Listar (busca, status, página) / criar   |
| `GET/PATCH /admin/tenants/:tenantId`                 | Detalhe / dados cadastrais               |
| `PATCH /admin/tenants/:tenantId/status`              | Ativar, suspender, cancelar              |
| `PUT /admin/tenants/:tenantId/storefront`            | Template e SEO                           |
| `PUT /admin/tenants/:tenantId/theme`                 | Identidade visual                        |
| `POST /admin/tenants/:tenantId/theme/uploads`        | URL pré-assinada de imagem               |
| `PUT /admin/tenants/:tenantId/settings`              | Informações comerciais                   |
| `PUT /admin/tenants/:tenantId/subscription`          | Plano e situação                         |
| `GET /admin/tenants/:tenantId/members`               | Membros e convites pendentes             |
| `POST /admin/tenants/:tenantId/invites`              | Convidar membro                          |
| `DELETE /admin/tenants/:tenantId/invites/:inviteId`  | Revogar convite                          |
| `DELETE /admin/tenants/:tenantId/members/:userId`    | Remover membro                           |
| `GET /admin/users` · `PATCH /admin/users/:id/status` | Usuários                                 |
| `POST /admin/invites`                                | Convidar Super Admin                     |
| `GET /admin/audit-logs`                              | Auditoria (filtros `tenantId`, `action`) |

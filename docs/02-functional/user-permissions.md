# Perfis e permissões

Perfis definidos na seção 3 do [`.CLAUDE.md`](../../.CLAUDE.md). Implementação
em [`security.md`](../04-architecture/security.md).

## Onde cada papel é definido

| Perfil         | Campo                              | Escopo                                        |
| -------------- | ---------------------------------- | --------------------------------------------- |
| Super Admin    | `User.platformRole = SUPER_ADMIN`  | Plataforma inteira                            |
| Store Admin    | `Membership.role = STORE_ADMIN`    | Uma loja                                      |
| Store Operator | `Membership.role = STORE_OPERATOR` | Uma loja                                      |
| Visitante      | — (sem login)                      | Vitrine pública, loja resolvida pelo hostname |

Um mesmo usuário pode ter vínculos com várias lojas, com papéis diferentes em
cada uma. A sessão tem **uma loja ativa** por vez, trocada via
`POST /auth/switch-tenant`.

## Matriz de permissões

✅ permitido · ❌ negado · — não se aplica. A coluna "Fase" indica quando a rota
passa a existir.

| Ação                                   | Super Admin | Store Admin | Store Operator | Fase  |
| -------------------------------------- | :---------: | :---------: | :------------: | :---: |
| Login, refresh, logout, trocar loja    |     ✅      |     ✅      |       ✅       |   2   |
| Listar/ver produtos da loja            |     ✅¹     |     ✅      |       ✅       |   2   |
| Alterar status de produto              |     ✅¹     |     ✅      |       ✅       |   2   |
| Listar leads / alterar status          |     ✅¹     |     ✅      |       ✅       |   2   |
| Criar/editar/arquivar produto, imagens |     ✅¹     |     ✅      |       ✅       |   5   |
| Editar informações comerciais          |     ✅¹     |     ✅      |       ❌       |   5   |
| Convidar/remover usuários da loja      |     ✅      |     ✅      |       ❌       |   5   |
| Cadastrar, ativar, suspender loja      |     ✅      |     ❌      |       ❌       |   3   |
| Template, identidade visual            |     ✅      |     ❌      |       ❌       |   3   |
| Domínios, publicar/despublicar vitrine |     ✅      |     ❌      |       ❌       | 3 / 6 |
| Planos e assinaturas                   |     ✅      | ver próprio |       ❌       |   3   |
| Auditoria                              | ✅ (global) |     ❌      |       ❌       |   3   |

¹ Super Admin age sobre uma loja pelas rotas `/admin/tenants/:tenantId/...`
(Fase 3), sempre auditado. Ele não usa as rotas `/store/*` sem vínculo com a
loja.

## Regras de estado

- Usuário `BLOCKED` não loga, perde o refresh e é barrado nas rotas de loja e
  de plataforma imediatamente.
- Usuário `INVITED` ainda não tem senha e não consegue logar.
- Loja `CANCELED` some da lista de lojas do usuário e bloqueia o painel.
- Loja `SUSPENDED` ou `PENDING` mantém o painel acessível; a vitrine pública
  de loja suspensa sai do ar (Fase 4).

## Rotas já disponíveis (Fase 2)

| Método e rota                          | Acesso                          |
| -------------------------------------- | ------------------------------- |
| `POST /api/auth/login`                 | Público                         |
| `POST /api/auth/refresh`               | Público (cookie)                |
| `POST /api/auth/logout`                | Público (cookie)                |
| `POST /api/auth/switch-tenant`         | Autenticado + cookie            |
| `GET /api/auth/me`                     | Autenticado                     |
| `POST /api/auth/invites/preview`       | Público (token no corpo)        |
| `POST /api/auth/invites/accept`        | Público (token no corpo)        |
| `GET /api/store/products`              | Membro da loja ativa            |
| `GET /api/store/products/:id`          | Membro da loja ativa            |
| `PATCH /api/store/products/:id/status` | Membro da loja ativa (auditado) |
| `GET /api/store/leads`                 | Membro da loja ativa            |
| `PATCH /api/store/leads/:id/status`    | Membro da loja ativa (auditado) |
| `GET /api/health`                      | Público                         |

A criação de convites existe como serviço (`InvitesService.create`) e ganha
rotas na Fase 3 (Super Admin) e na Fase 5 (Store Admin).

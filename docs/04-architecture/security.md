# Segurança: autenticação e autorização

Complementa [`multi-tenant.md`](multi-tenant.md) e
[`user-permissions.md`](../02-functional/user-permissions.md).

## Autenticação

| Item          | Decisão                                                                                 |
| ------------- | --------------------------------------------------------------------------------------- |
| Senhas        | Argon2id (`@node-rs/argon2`); mínimo de 10 caracteres                                   |
| Access token  | JWT HS256, 15 min (`JWT_ACCESS_TTL_SECONDS`), enviado em `Authorization: Bearer`        |
| Refresh token | Opaco (32 bytes aleatórios), 30 dias (`REFRESH_TOKEN_TTL_DAYS`), cookie `refresh_token` |
| Cookie        | `HttpOnly`, `SameSite=Strict`, `Path=/api/auth`, `Secure` em produção                   |
| Armazenamento | Banco guarda só o SHA-256 dos tokens (refresh e convite)                                |
| Rate limit    | 120 req/min por IP no geral; 10/min em login, refresh e convites                        |

### Conteúdo do access token

```json
{
  "sub": "<userId>",
  "pr": "SUPER_ADMIN",
  "tid": "<tenantId ativo>",
  "iat": 0,
  "exp": 0
}
```

`pr` e `tid` são opcionais. O token **declara** a loja ativa, mas não é a fonte
de autorização: cada rota de loja confere o vínculo no banco.

### Rotação e detecção de roubo

1. Login cria uma **família** de sessão com um refresh token.
2. Cada `POST /auth/refresh` marca o token atual como rotacionado e emite outro
   na mesma família (operação atômica: duas chamadas simultâneas não geram duas
   sessões).
3. Se um token **já rotacionado** for reapresentado, a família inteira é
   revogada: o atacante e o usuário legítimo precisam logar de novo.
4. Logout revoga a família. Usuário bloqueado tem a família revogada no
   próximo refresh.

### Respostas que não vazam informação

- E-mail inexistente e senha errada retornam a mesma mensagem (401), e o tempo
  de resposta é igualado com uma verificação Argon2 fictícia.
- Convite inválido, expirado, usado ou revogado retorna sempre 404 genérico.
- Registro de outra loja retorna 404 (como se não existisse), nunca 403.
- Erros não tratados viram 500 sem detalhes; erros conhecidos do Prisma são
  traduzidos (P2025 → 404, P2002/P2003 → 409).

## Autorização

Ordem dos guards em uma rota de loja:

```text
ThrottlerGuard → JwtAuthGuard (global) → StoreAccessGuard (@StoreAccess)
```

| Guard / decorator         | Função                                                                                                                                     |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `JwtAuthGuard` (global)   | Exige access token válido; `@Public()` libera a rota                                                                                       |
| `@StoreAccess(...papéis)` | Confere no banco: vínculo com a loja ativa, usuário `ACTIVE`, loja não `CANCELED`, papel permitido. Só então define o tenant da requisição |
| `@PlatformAdmin()`        | Confere no banco: usuário `ACTIVE` com `platformRole = SUPER_ADMIN`                                                                        |

Como os guards consultam o banco a cada requisição, bloquear um usuário ou
remover um vínculo tem efeito imediato, mesmo com access token ainda válido.

## Escopo de dados

- `TenantPrismaService.client`: Prisma Client estendido que injeta o tenant em
  toda operação dos modelos de loja e **falha** se não houver tenant no
  contexto. É o padrão para código de loja.
- `PrismaService`: acesso sem escopo, só para autenticação e código de
  plataforma.
- `runInTenant(tenantId, fn)`: executa em nome de uma loja (jobs, Super Admin),
  depois de o chamador já ter autorizado o acesso.
- O contexto da requisição (`nestjs-cls`) guarda `userId`, `tenantId`, `ip` e
  `userAgent`; `tenantId` só é preenchido pelo `StoreAccessGuard`.

## Convites

- Token aleatório no link do e-mail; banco guarda o hash; validade de 72 h
  (`INVITE_TTL_HOURS`).
- O token vai no corpo das requisições (`POST /auth/invites/preview` e
  `/accept`), nunca na URL, para não aparecer em logs.
- Novo convite para o mesmo e-mail e escopo revoga o anterior.
- Conta nova define nome e senha ao aceitar. Conta já ativa confirma a senha
  atual, que não é alterada.
- Aceite é atômico: um convite não gera dois vínculos.

## Auditoria

`AuditService.record()` grava ator, loja, IP e user agent a partir do contexto.
`@Audited({ action, entityType })` registra a ação quando o handler termina com
sucesso. Já auditados: `invite.create`, `invite.accept`,
`product.status.update`, `lead.status.update`.

## Headers de segurança

- **API** (`helmet`): CSP `default-src 'none'; frame-ancestors 'none'`,
  HSTS, `nosniff`, `Cross-Origin-Resource-Policy: same-site`.
- **Vitrine** (`helmet` no `server.ts`): HSTS, `nosniff`, `X-Frame-Options`,
  `Referrer-Policy: strict-origin-when-cross-origin`. Sem CSP por enquanto: o
  SSR do Angular injeta estilos e script inline (exigiria nonce por
  requisição).

## IP do visitante

O rate limit e a auditoria usam `req.ip`. Atrás de proxy, `TRUST_PROXY`
define de quem aceitar `X-Forwarded-For`. Na Vercel o SSR chama a API pela
internet e o `X-Forwarded-For` é reescrito; por isso o SSR envia
`x-client-ip` junto de `x-internal-secret` (`INTERNAL_API_SECRET`). Só com o
segredo correto a API adota esse IP; cabeçalhos forjados são ignorados.

## LGPD

- Lead exige aceite explícito (`consentAt`).
- **Exclusão a pedido do titular:** administradores da loja apagam o lead
  (`DELETE /store/leads/:id`, botão "Excluir dados"). A auditoria guarda só o
  id, sem dados pessoais.
- **Retenção:** o job diário/periódico apaga leads com mais de
  `LEAD_RETENTION_MONTHS` (padrão 24) e eventos anônimos da vitrine com mais
  de `EVENT_RETENTION_MONTHS` (13), além de sessões e convites vencidos há
  mais de 30 dias.
- Cliques no WhatsApp não guardam dados pessoais.

## Portal do cliente ("Minha moto")

Acesso do cliente final, separado do login dos painéis:

- **Código de acesso:** 6 dígitos, enviado ao e-mail cadastrado na loja.
  - Vale 10 minutos, aceita no máximo 5 tentativas erradas e serve uma vez só.
  - O banco guarda só o SHA-256 (`CustomerAccessCode`).
  - O pedido de código responde igual para CPF desconhecido, para não revelar
    quem é cliente.
  - Limites: 5 pedidos/min e 10 verificações/min por IP; um código novo por
    cliente a cada 60 s.
- **Sessão:**
  - token aleatório no cookie `customer_session` (httpOnly, `SameSite=Lax`,
    `Secure` em produção, `Path=/api/public/customer`), com validade de 30
    dias;
  - o banco guarda só o hash (`CustomerSession`).
  - A vitrine repassa o cookie à API apenas nessas rotas (`server.ts`).
- **`CustomerSessionGuard`:** roda depois do `PublicStorefrontGuard` e só
  aceita sessões do tenant do hostname. O cookie de uma loja não abre outra,
  e um cliente só vê e altera as próprias motos.
- **Carregamento:** as páginas do portal carregam os dados só no navegador.
  O cookie não passa pela renderização no servidor.

## Rotas internas

`GET /api/internal/jobs/run` exige `Authorization: Bearer $CRON_SECRET` e
não existe (404) sem o segredo configurado.

`GET /api/internal/domains/allowed` é pública: responde só se um hostname é
uma vitrine publicada (informação que qualquer visitante já obtém abrindo o
endereço). Serve ao emissor de SSL sob demanda; ver
[`multi-domain.md`](multi-domain.md).

## Logs

`Authorization` e `Cookie` são mascarados nos logs HTTP. Tokens de convite não
aparecem em URLs.

## Pendências

- Trocar `HS256` por chave assimétrica, se outros serviços precisarem validar
  tokens.
- Política de senha mais forte (lista de senhas vazadas) — Fase 7.
- Avaliar Row Level Security no PostgreSQL como camada extra.

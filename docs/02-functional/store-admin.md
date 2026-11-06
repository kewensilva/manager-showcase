# Painel do lojista (Store Admin)

App `apps/store-admin` (porta 4300). Rotas de API em `/api/store/*`; a loja é
sempre a **loja ativa da sessão**, validada no banco a cada requisição
(`@StoreAccess`). Perfis em
[`user-permissions.md`](user-permissions.md).

## Telas

| Tela              | Rota                              | Quem            | O que faz                                                                                                                                          |
| ----------------- | --------------------------------- | --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Login             | `/login`                          | membros de loja | Recusa contas sem vínculo com loja                                                                                                                 |
| Aceite de convite | `/convite#token=…`                | convidados      | Define nome e senha (ou confirma a senha atual)                                                                                                    |
| Início            | `/dashboard`                      | todos           | Vitrine (status, template, link), contatos novos e em 30 dias, cliques no WhatsApp, veículos na vitrine, rascunhos, uso do plano, últimos contatos |
| Veículos          | `/produtos`                       | todos           | Lista com busca, filtro de status (arquivados à parte), capa, preço e contatos por veículo                                                         |
| Veículo           | `/produtos/novo`, `/produtos/:id` | todos           | Dados, especificações, fotos e status                                                                                                              |
| Contatos          | `/leads`                          | todos           | Filtro por status (com contagem), busca por nome/e-mail/telefone, mudança de status, atalhos para WhatsApp, ligação e e-mail                       |
| Dados da loja     | `/loja`                           | administradores | Contato, endereço e "sobre" exibidos na vitrine                                                                                                    |
| Equipe            | `/equipe`                         | administradores | Convidar, mudar papel, remover membro, revogar convite                                                                                             |

Quem tem mais de uma loja troca a loja ativa no menu lateral; o painel
recarrega do zero, sem resto de dados da loja anterior.

O lojista **não** altera template, cores, domínio nem publicação da vitrine
(seção 3 do `.CLAUDE.md`). Essas ações são do Master Admin.

Pós-venda (grupo do menu): **Clientes**, **Vendas**, **Oficina**,
**Revisões** e **Garantias**. Ver [`aftersales.md`](aftersales.md).

No cadastro do veículo também ficam a **Personalização na vitrine** (cores,
acessórios e serviços, ver [`configurator.md`](configurator.md)) e o **Plano
de manutenção** do modelo. Em **Contatos**, os orçamentos do configurador
mostram a configuração e têm o botão **Registrar venda**.

## Cadastro de veículo (seção 13)

1. **Dados e especificações** — nome, categoria, marca, modelo, ano,
   condição, preço (vazio = "sob consulta"), descrição, destaque; autonomia,
   velocidade, potência, bateria, recarga, peso e itens livres
   ("Garantia: 12 meses"). Decimais aceitam vírgula.
2. **Salvar rascunho** — o endereço na vitrine (`/veiculos/<slug>`) é gerado
   a partir do nome e fica único na loja (`-2`, `-3`…). Pode ser editado depois.
3. **Fotos** — até 12, JPG/PNG/WebP de até 8 MB, enviadas direto ao storage.
   Arrastar reordena; a primeira é a capa. Cada foto tem legenda (texto
   alternativo).
4. **Publicar** — o produto passa a `ACTIVE` e aparece na vitrine na hora.
   Sem fotos, o painel pede confirmação.

Status e efeito na vitrine:

| Status       | Na vitrine | Conta no limite do plano |
| ------------ | ---------- | ------------------------ |
| Rascunho     | não        | sim                      |
| Ativo        | sim        | sim                      |
| Indisponível | não        | sim                      |
| Arquivado    | não        | não                      |

## Regras

- **Limite do plano:** criar ou desarquivar veículo acima de
  `Plan.maxProducts` é recusado; convidar acima de `Plan.maxUsers` (membros +
  convites pendentes) também. Sem assinatura vigente, não há limite.
- **Fotos:** a API só registra chaves com prefixo
  `tenants/<loja>/products/<produto>/`; posições ficam sempre contíguas
  (0, 1, 2…) após remover ou reordenar.
- **Equipe:** ninguém remove a si mesmo; a loja sempre mantém ao menos um
  administrador (nem remoção nem rebaixamento do último).
- **Contato pelo WhatsApp:** o painel monta o link `wa.me` com DDI 55 quando o
  telefone tem 10–11 dígitos.

## Auditoria

`product.create`, `product.update`, `product.status.update`,
`product.image.add`, `product.image.reorder`, `product.image.remove`,
`lead.status.update`, `lead.delete`, `settings.update`, `invite.create`, `invite.revoke`,
`membership.role.update`, `membership.remove` — com autor, loja, IP e user agent.

## Rotas da API

| Método e rota                                                 | Quem            |
| ------------------------------------------------------------- | --------------- |
| `GET /store/overview`                                         | todos           |
| `GET/POST /store/products`                                    | todos           |
| `GET/PATCH /store/products/:id`                               | todos           |
| `PATCH /store/products/:id/status`                            | todos           |
| `POST /store/products/:id/images/uploads`                     | todos           |
| `POST /store/products/:id/images`                             | todos           |
| `PATCH /store/products/:id/images/order`                      | todos           |
| `PATCH/DELETE /store/products/:id/images/:imageId`            | todos           |
| `GET /store/leads` · `GET /store/leads/:id`                   | todos           |
| `PATCH /store/leads/:id/status`                               | todos           |
| `GET/PUT /store/settings`                                     | administradores |
| `GET /store/team`                                             | administradores |
| `POST /store/team/invites` · `DELETE /store/team/invites/:id` | administradores |
| `PATCH/DELETE /store/team/members/:userId`                    | administradores |

## Pendências

- Variantes otimizadas das fotos (redimensionar/converter). Na Vercel, a
  alternativa mais simples é servir as imagens pela transformação do Supabase
  Storage (`/render/image/…`) em vez de gerar variantes na API.

# Pós-venda

Depois da venda, a plataforma acompanha a moto: garantia, revisões
preventivas com lembrete, oficina (ordens de serviço) e o portal do cliente
("Minha moto"). Tudo é por loja (`tenantId`, isolado como o resto).

## Fluxo

```text
Contato (orçamento) ── Registrar venda ──▶ Venda
                                            ├─ Garantias (veículo, bateria, estendida)
                                            ├─ Revisões (plano do modelo) ──▶ lembretes ──▶ OS
                                            └─ OS (reparo, garantia, revisão)
Cliente ── Minha moto (CPF + código) ──▶ vê tudo e pede agendamento
```

## Venda

- **Registrar:** em **Contatos › Registrar venda** (traz cliente, veículo, cor
  e total do orçamento) ou em **Vendas › Registrar venda**.
- **Cliente:** um já cadastrado, ou um novo, com CPF válido e aceite da LGPD.
  Se o CPF já existe, a venda usa o cadastro que existe.
- **O que a venda cria (numa transação):**
  - **Garantias:** prazos da ficha técnica (`warrantyMonths` e
    `batteryWarrantyMonths`), contados da data da venda. A garantia estendida
    comprada no configurador começa quando a do veículo termina.
  - **Revisões:** do plano de manutenção do modelo. A data é a venda + meses;
    itens só por km ficam sem data.
  - **Lead:** passa a `CONVERTED`.
- **Dados copiados:** a venda guarda o nome do veículo e a configuração.
  Mudar o catálogo depois não altera a venda.
- **Chassi:** único por loja.
- **Apagar:** só administradores, e só se a venda não tiver OS.

## Plano de manutenção

**Veículo › Plano de manutenção:** revisões com km e/ou meses, itens
verificados e preço estimado. Há uma sugestão pronta (1.000 km/3 meses,
6 meses, anual). O plano vale para vendas futuras; agendas já criadas não
mudam.

## Revisões e lembretes

- **Status:**

  | Status              | Significado                                 |
  | ------------------- | ------------------------------------------- |
  | Prevista            | Ainda não agendada                          |
  | Pedida pelo cliente | O cliente pediu agendamento no portal       |
  | Agendada            | A loja definiu a data                       |
  | Feita               | Revisão concluída                           |
  | Não realizada       | Venceu há mais de 30 dias, marcada pelo job |

- **Tela Revisões:** filtros (próximos 30 dias, atrasadas, pedidas, agendadas,
  feitas). Em cada revisão dá para agendar a data, abrir a OS da revisão ou
  marcar como feita.
- **Fila de lembretes de hoje:** revisões que vencem em até 15 dias ou estão
  atrasadas, e que ainda não receberam o aviso desta etapa.
  - O botão **Enviar no WhatsApp** abre a conversa já escrita e registra o
    envio (`ReminderLog`).
  - Não há API paga de WhatsApp.
- **E-mail automático** (job, junto da limpeza LGPD), para clientes com
  e-mail:
  - 15 dias antes (`due_soon`) e no dia (`due_today`), uma vez por etapa;
  - sem SMTP, a tentativa fica no log e repete na próxima execução.

## Oficina (OS)

- **Número:** sequencial por loja.
- **Tipos:** reparo, garantia e revisão.
- **Quadro:** aberta → em andamento ⇄ aguardando peças → pronta → entregue
  (ou cancelada).
- **Itens:** peças e mão de obra (quantidade × valor). O total é calculado em
  centavos.
- **Pronta:** e-mail para o cliente, e botão "Avisar no WhatsApp".
- **Entregue:** conclui as revisões ligadas à OS.
- **Cancelada:** a revisão ligada volta para "Prevista".
- **Entregue ou cancelada:** a OS não pode mais ser alterada.
- **Impressão:** pelo navegador (os botões somem na impressão).

## Garantia

- **Tela Garantias:** vigentes, vencendo em 30 dias e vencidas.
- **Acionar:** na venda, com a descrição do problema. A OS de garantia pode
  ser aberta junto.
- **Acionamento:** em análise → aprovado/negado → concluído.

## Portal do cliente ("Minha moto")

Na vitrine: link no rodapé dos 6 templates.

- `/minha-moto/entrar`: CPF, depois um código de 6 dígitos enviado ao
  e-mail cadastrado.
  - A resposta é a mesma, exista ou não o CPF.
  - Sem e-mail cadastrado, a página orienta o cliente a falar com a loja
    pelo WhatsApp.
- `/minha-moto` mostra cada moto, com:
  - garantias (barra de tempo restante);
  - revisões, com o botão **"Pedir agendamento"** (a revisão vira "Pedida
    pelo cliente");
  - histórico de OS.
- **Carregamento:** os dados vêm só no navegador; as páginas são `noindex` e
  sem cache.
- **Segurança:** ver [`security.md`](../04-architecture/security.md#portal-do-cliente-minha-moto).

## Início do painel

Cartões do pós-venda:

- lembretes para hoje;
- revisões em 7 dias;
- revisões atrasadas ou pedidas;
- OS em aberto (e prontas);
- garantias vencendo em 30 dias.

## API (`/api/store/aftersales`, loja ativa)

| Rota                                                               | Uso                                   |
| ------------------------------------------------------------------ | ------------------------------------- |
| `GET overview`                                                     | Indicadores do início                 |
| `GET/POST customers`, `GET/PATCH customers/:id`                    | Clientes e ficha com histórico        |
| `GET/POST sales`, `GET/PATCH/DELETE sales/:id`                     | Vendas (DELETE: administradores)      |
| `GET warranties`, `POST warranties/:id/claims`, `PATCH claims/:id` | Garantias e acionamentos              |
| `GET maintenance`, `PATCH maintenance/:id`                         | Agenda de revisões                    |
| `POST maintenance/:id/service-order`                               | OS da revisão                         |
| `GET reminders`, `POST maintenance/:id/reminders`                  | Fila de lembretes e registro de envio |
| `GET/PUT products/:id/maintenance-plan`                            | Plano do modelo                       |
| `GET/POST service-orders`, `GET/PATCH service-orders/:id`          | OS                                    |
| `PUT service-orders/:id/items`, `PATCH service-orders/:id/status`  | Itens e status                        |

Portal (`/api/public/customer`, pelo hostname da loja): `POST login`,
`POST verify`, `GET me`, `POST maintenance/:id/request`, `POST logout`.

Todas as escritas do painel são auditadas (`sale.create`,
`service_order.status.update`, `warranty.claim.create`…).

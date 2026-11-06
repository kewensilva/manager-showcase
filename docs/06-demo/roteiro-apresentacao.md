# Roteiro de apresentação para clientes

Demonstração local, sem Docker, em cerca de 15 minutos. A história contada:
**"você recebe uma vitrine pronta, cadastra seus veículos sozinho e os
contatos chegam organizados no seu painel"**.

## Antes da reunião (10 min)

1. Banco de desenvolvimento no ar (Postgres embutido do Prisma) e `.env` com
   `STORAGE_DRIVER=local` e `MAIL_OUTBOX_DIR` (ver README › Sem Docker).
2. Suba tudo e espere os quatro apps responderem:

   ```bash
   NX_TUI=false pnpm dev
   ```

3. Abra quatro abas, já logadas, nesta ordem:

   | Aba | URL                                | Login                                   |
   | --- | ---------------------------------- | --------------------------------------- |
   | 1   | http://volt-motos.localhost:4000   | (vitrine pública)                       |
   | 2   | http://localhost:4300              | `admin@voltmotos.test` / `showcase-dev` |
   | 3   | http://localhost:4200              | `admin@showcase.test` / `showcase-dev`  |
   | 4   | http://eco-scooters.localhost:4000 | (vitrine pública, outro template)       |

4. Tenha à mão as fotos que vai enviar ao vivo. Fotos reais do cliente
   impressionam mais; na falta delas, há imagens ilustrativas em
   `tmp/demo-assets`.
5. Use o Chrome em janela anônima ou com zoom 110%, e feche notificações.

> As fotos das lojas de exemplo são ilustrações geradas (marcadas como
> "Imagem ilustrativa"). Se apagar `tmp/storage`, elas somem e os cards
> voltam a mostrar só o gradiente.

## 1. A vitrine que o cliente final vê (3 min) — aba 1

- Página inicial: logo, cores e chamada da loja; botão flutuante de WhatsApp.
- **Veículos**: filtros por categoria, preço e autonomia; ordenação.
- Abra um veículo: fotos, especificações, preço ("sob consulta" quando vazio).
- Mostre no celular (DevTools › modo responsivo) — a maioria dos visitantes
  vem de lá.
- Aba 4: mesma plataforma, **outro template e outra identidade**. "Cada loja
  tem a sua cara, sem custo de site sob medida."

## 2. O lojista cadastra um veículo sozinho (4 min) — aba 2

1. **Início**: contatos novos, cliques no WhatsApp, veículos na vitrine.
2. **Veículos › Novo veículo**: nome, marca, preço, autonomia → **Salvar
   rascunho**.
3. Envie 2–3 fotos (a primeira vira a capa).
4. Recarregue a aba 1 em `/veiculos`: o rascunho **não** aparece.
5. **Publicar na vitrine** → recarregue a aba 1: o veículo está lá, com as
   fotos.

## 3. O contato chega organizado (3 min) — abas 1 e 2

1. Na vitrine, abra o veículo recém-publicado e preencha **Quero ser
   contatado** (nome, telefone, mensagem, aceite LGPD).
2. Aba 2 › **Contatos**: o lead aparece com o veículo de interesse.
3. Mude o status para **Contatado**, depois **Negociando** e **Convertido**.
4. Clique no WhatsApp da vitrine e volte ao **Início**: o clique foi contado.
   "Você sabe quantas pessoas a vitrine levou para o seu WhatsApp."

## 3b. Personalização e pós-venda (5 min) — abas 1 e 2

- Na vitrine, abra um veículo e clique em **Personalizar e ver o total**.
  Troque a cor, marque o baú e a garantia estendida, e envie o orçamento.
- No painel, em **Contatos**, mostre o orçamento com os itens e o total.
  Clique em **Registrar venda**: a moto já sai com as garantias (incluindo a
  estendida) e a agenda de revisões.
- Em **Revisões**, mostre a fila de lembretes de hoje e o botão do WhatsApp.
- Em **Oficina**, abra a OS de exemplo, some uma peça e marque como pronta.
- Na vitrine, mostre **Minha moto** (link no rodapé): o cliente entra com o
  CPF e um código que chega por e-mail.

## 4. Nós colocamos uma loja nova no ar (5 min, opcional) — aba 3

1. **Lojas › Nova loja**: nome (o slug vira o subdomínio) → **Criar loja e
   continuar**.
2. Dados comerciais (WhatsApp, cidade) → template → identidade visual (envie
   um logo, escolha as cores).
3. **Convite**: informe um e-mail qualquer. Sem servidor de e-mail, o convite
   vira um arquivo; para pegar o link:

   ```bash
   grep -ho 'http[^"]*convite[^"]*' "$(ls -t tmp/mail-outbox/*.json | head -1)" | head -1
   ```

   Abra o link numa janela anônima e crie a senha do lojista.

4. **Ativar loja** → **Publicar vitrine**. Abra `http://<slug>.localhost:4000`.
5. Fale do domínio próprio (www.loja.com.br): a tela **Domínios** mostra os
   registros DNS (TXT + CNAME) que o cliente ou nós configuramos.

## Perguntas que costumam surgir

| Pergunta                     | Resposta curta                                                   |
| ---------------------------- | ---------------------------------------------------------------- |
| Posso usar meu domínio?      | Sim, com verificação DNS e HTTPS automático.                     |
| Outra loja vê meus dados?    | Não: cada loja só acessa os próprios veículos e contatos.        |
| E a LGPD?                    | Aceite no formulário, retenção configurável e exclusão a pedido. |
| Quantos veículos/usuários?   | Pelo plano (o painel mostra o uso: ex. "Veículos: 3 de 100").    |
| Tem vendas/pagamento online? | Não no MVP: a vitrine gera contatos e conversas no WhatsApp.     |

## Depois da reunião

Para voltar ao estado inicial, recrie o banco de desenvolvimento. Isso **apaga
tudo** o que foi criado na demonstração (lojas, veículos e leads novos):

```bash
pnpm prisma migrate reset --force
```

As imagens das lojas de exemplo continuam em `tmp/storage`, porque as chaves do
seed não mudam. Fotos enviadas durante a demonstração ficam órfãs na pasta, sem
efeito na vitrine.

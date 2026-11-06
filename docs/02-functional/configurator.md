# Configurador da vitrine

O cliente monta o veículo antes de chamar a loja: escolhe a **cor** (com as
fotos dela), soma **acessórios** e **serviços**, vê o total e envia o
**orçamento**. O orçamento vira um contato no painel com tudo o que foi
escolhido, e pode ser enviado também pelo WhatsApp.

## Na vitrine

- A página do veículo mostra o botão **"Personalizar e ver o total"** quando o
  veículo tem cores ou adicionais cadastrados.
- Rota `/veiculos/:slug/personalizar` (`apps/storefront/src/app/pages/configurator-page.ts`):
  1. **Cor:** amostra, nome e acréscimo. A galeria troca para as fotos da cor;
     sem fotos próprias, usa as gerais.
  2. **Acessórios:** caixas de seleção com preço.
  3. **Serviços:** caixas de seleção com preço.
  4. **Resumo:** itens, total e formulário (nome, telefone e/ou e-mail, aceite
     da LGPD).
- A barra de total fica fixa no rodapé da tela enquanto o configurador está à
  vista.
- A escolha fica na URL (`?cor=<id>&itens=<id>,<id>`), então o link pode ser
  compartilhado.
- **Enviar orçamento pelo WhatsApp:** abre a conversa com o texto do orçamento
  no próprio clique (navegadores de celular bloqueiam abas abertas depois de
  uma espera) e grava o contato em seguida.
- **Enviar orçamento para a loja:** só grava o contato.
- Veículo "sob consulta": o total fica em aberto, e o resumo mostra quanto
  somam os itens escolhidos.

## No painel

- **Veículo › Personalização na vitrine:**
  - cores (nome, amostra, acréscimo, padrão);
  - acessórios e serviços (preço, descrição, "na vitrine").
- Serviço tem um tipo, e o pós-venda usa esse tipo ao registrar a venda:
  - **Garantia estendida** (com meses): vira uma garantia `EXTENDED` que
    começa quando a do veículo termina.
  - **Emplacamento**, **plano de revisões** e **outro**: ficam registrados na
    configuração da venda.
- Em **Fotos**, cada foto pode ser marcada com uma cor ("Todas as cores" = foto
  geral).
- Em **Contatos**, o orçamento aparece com cor, itens e total. O botão
  **"Registrar venda"** leva tudo para o pós-venda.

## Regras

- **Preço calculado pelo servidor:** a API recalcula o orçamento com os preços
  do banco (`buildConfiguration` em `libs/shared/contracts/src/lib/configuration.ts`,
  em centavos). O total enviado pelo navegador nunca é usado.
- **Itens válidos:** cor ou item de outro veículo, item repetido ou inativo
  levam a `400`.
- **Configuração congelada:** o lead guarda a escolha (`Lead.configuration`,
  `ConfigurationSnapshot`). Mudar preços ou apagar itens depois não altera
  orçamentos antigos.
- **Limites:** até 12 cores e 30 adicionais por veículo.
  - Apagar uma cor transforma as fotos dela em fotos gerais.
  - No banco, valem no máximo uma cor padrão (índice parcial), amostra
    `#RRGGBB` e preços ≥ 0.

## API

| Rota                                            | Uso                                                           |
| ----------------------------------------------- | ------------------------------------------------------------- |
| `GET /api/public/products/:slug`                | `colors` (com `images`) e `addons` ativos                     |
| `POST /api/public/leads`                        | `configuration: { colorId?, addonIds[] }`, devolve o snapshot |
| `PUT /api/store/products/:id/customization`     | Substitui cores e adicionais (ids mantidos são atualizados)   |
| `PATCH /api/store/products/:id/images/:imageId` | `colorId` da foto                                             |

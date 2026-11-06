# Vitrine pública

App `apps/storefront` (Angular SSR, porta 4000). Cada loja é servida no seu
domínio; ver [`multi-domain.md`](../04-architecture/multi-domain.md).

## Páginas

| Rota              | Conteúdo                                                                                           |
| ----------------- | -------------------------------------------------------------------------------------------------- |
| `/`               | Página inicial do template da loja (destaques, sobre, WhatsApp)                                    |
| `/veiculos`       | Catálogo com busca, categoria, preço máximo, autonomia mínima, ordenação e paginação (tudo na URL) |
| `/veiculos/:slug` | Galeria, preço, especificações, descrição, WhatsApp e formulário de contato                        |
| `/contato`        | Dados da loja, WhatsApp e formulário                                                               |
| qualquer outra    | 404                                                                                                |

Só aparecem produtos `ACTIVE` da própria loja. Rascunhos, indisponíveis e
arquivados retornam 404. Preço nulo aparece como "Sob consulta".

O filtro do catálogo é um formulário `GET` comum: funciona sem JavaScript e
cada combinação de filtros é um link compartilhável.

Também:

| Rota                           | Conteúdo                                                                                   |
| ------------------------------ | ------------------------------------------------------------------------------------------ |
| `/veiculos/:slug/personalizar` | Configurador: cor, acessórios, serviços e orçamento ([`configurator.md`](configurator.md)) |
| `/minha-moto/entrar`           | Portal do cliente: CPF + código por e-mail ([`aftersales.md`](aftersales.md))              |
| `/minha-moto`                  | Garantias, revisões (com pedido de agendamento) e OS das motos do cliente                  |

## Templates

| Template             | Visual                                                                                |
| -------------------- | ------------------------------------------------------------------------------------- |
| Clássico (`classic`) | Barra de contato, cabeçalho claro, títulos com serifa, rodapé na cor secundária       |
| Moderno (`modern`)   | Cabeçalho fixo translúcido, banner com texto sobreposto, cards grandes e arredondados |
| Impacto (`bold`)     | Fundo escuro na cor secundária, tipografia em caixa alta, destaques na cor primária   |

Cada template define a moldura (layout) e a página inicial. Catálogo, detalhe
e contato são compartilhados e herdam o visual por variáveis CSS do layout
(`--card-bg`, `--card-radius`, `--button-radius`…). Cores da loja chegam como
`--store-primary` e `--store-secondary`. Detalhes em
[`template-engine.md`](../04-architecture/template-engine.md).

Imagens que não carregam dão lugar a um gradiente nas cores da loja (sem ícone
de imagem quebrada).

## Contato e leads

- **Formulário**: nome, telefone e/ou e-mail, mensagem e aceite LGPD
  obrigatório. Na página do veículo, o lead fica ligado ao produto
  (`PRODUCT_PAGE`); na de contato, `CONTACT_FORM`.
- **Antirrobô**: campo escondido ("website"); envio com ele preenchido recebe
  sucesso mas não é gravado. Limite de 5 envios por minuto por IP.
- **WhatsApp**: botão flutuante e botões nas páginas abrem `wa.me` com
  mensagem pronta. O clique é registrado como `StorefrontEvent`
  (`WHATSAPP_CLICK`, sem dados pessoais) e **não** cria lead (seção 13 do
  `.CLAUDE.md`).

## SEO

Renderizado no servidor, por loja e por página:

- `<title>` e `description` (SEO da vitrine definido no Master Admin; detalhe
  do veículo usa nome, preço e descrição).
- URL canônica no domínio principal da loja.
- Open Graph (`og:title`, `og:description`, `og:url`, `og:image`, `og:type`).
- JSON-LD: `AutoDealer` na home e `Product` com `Offer` no detalhe.
- `noindex` e status HTTP 404 em páginas inexistentes.
- `/robots.txt` e `/sitemap.xml` por loja (home, catálogo, contato e cada
  veículo ativo, com data de atualização).
- Favicon e cores da loja aplicados no HTML do servidor.

## API pública

Todas exigem o hostname de uma vitrine publicada (`x-storefront-host` ou
`Host`).

| Rota                                     | Uso                                                                                               |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------- |
| `GET /api/public/storefront`             | Loja, tema, template e SEO                                                                        |
| `GET /api/public/products`               | Catálogo (`search`, `category`, `minPrice`, `maxPrice`, `minRangeKm`, `sort`, `page`, `pageSize`) |
| `GET /api/public/products/:slug`         | Detalhe do veículo                                                                                |
| `GET /api/public/sitemap`                | Caminhos para o sitemap                                                                           |
| `POST /api/public/leads`                 | Contato (202)                                                                                     |
| `POST /api/public/events/whatsapp-click` | Contagem de clique (204)                                                                          |

Contrato TypeScript em
[`libs/shared/contracts/src/lib/storefront.ts`](../../libs/shared/contracts/src/lib/storefront.ts).

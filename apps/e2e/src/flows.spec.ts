import { expect, test, type Browser, type Page } from '@playwright/test';
import {
  MASTER_ADMIN,
  STORE_ADMIN,
  SUPER_ADMIN,
  inviteLink,
  lastEmailTo,
  login,
  storefront,
} from './support';

/**
 * Os três fluxos da seção 13 do .CLAUDE.md, pelo navegador e em sequência:
 * a loja criada no fluxo 1 recebe o veículo do fluxo 2, que recebe o lead do
 * fluxo 3. Cada papel usa um contexto próprio (sessões separadas).
 */
test.describe.serial('Fluxos principais', () => {
  const store = { name: 'Loja Playwright', slug: 'loja-playwright' };
  const owner = {
    name: 'Dona da Loja',
    email: 'dona@lojaplaywright.test',
    password: 'senha-da-dona-123',
  };
  const vehicle = { name: 'Moto Playwright 1', slug: 'moto-playwright-1' };

  async function newPage(browser: Browser): Promise<Page> {
    const context = await browser.newContext();
    return context.newPage();
  }

  test('1. Super Admin cadastra, convida o proprietário e publica a loja', async ({
    browser,
  }) => {
    const admin = await newPage(browser);
    await login(admin, MASTER_ADMIN, SUPER_ADMIN.email, SUPER_ADMIN.password);

    // Passos 1–2: dados da loja e informações comerciais.
    await admin.goto(`${MASTER_ADMIN}/lojas/nova`);
    await admin.getByLabel('Nome da loja').fill(store.name);
    await expect(admin.getByLabel('Slug (subdomínio)')).toHaveValue(store.slug);
    await admin.getByRole('button', { name: 'Criar loja e continuar' }).click();
    await expect(admin.getByText(`${store.slug}.localhost`)).toBeVisible();
    const step = (name: string) => admin.getByRole('region', { name });
    const commercial = step('Informações comerciais');
    await commercial.getByLabel('WhatsApp').fill('55 11 97777-1234');
    await commercial
      .getByRole('button', { name: 'Salvar e continuar' })
      .click();

    // Passo 3: template.
    // O rádio é visualmente oculto: o usuário clica no card.
    const template = step('Template');
    await template.getByText('Impacto', { exact: true }).click();
    await expect(
      template.getByRole('radio', { name: 'Impacto' }),
    ).toBeChecked();
    await template.getByRole('button', { name: 'Salvar e continuar' }).click();

    // Passo 4: identidade visual (cores padrão).
    const theme = step('Identidade visual');
    await expect(theme.getByLabel('Nome exibido na vitrine')).toHaveValue(
      store.name,
    );
    await theme.getByRole('button', { name: 'Salvar e continuar' }).click();

    // Passo 6: convite do proprietário por e-mail.
    const invite = step('Convidar proprietário');
    await invite.getByLabel('E-mail', { exact: true }).fill(owner.email);
    await invite.getByRole('button', { name: 'Enviar convite' }).click();
    await expect(admin).toHaveURL(/\/lojas\/[0-9a-f-]{36}$/);

    // Passos 7–8: ativar e publicar.
    await admin.getByRole('button', { name: 'Ativar loja' }).click();
    await expect(
      admin.getByText('Ativa', { exact: true }).first(),
    ).toBeVisible();
    const publish = admin.getByRole('button', { name: 'Publicar vitrine' });
    await expect(publish).toBeEnabled();
    await publish.click();
    await expect(
      admin.getByRole('button', { name: 'Despublicar' }),
    ).toBeVisible();

    // Proprietário aceita o convite pelo link do e-mail.
    const email = await lastEmailTo(owner.email);
    expect(email.subject).toContain(store.name);
    const guest = await newPage(browser);
    await guest.goto(inviteLink(email.text));
    await expect(guest.getByText(store.name)).toBeVisible();
    await guest.getByLabel('Seu nome').fill(owner.name);
    await guest.getByLabel('Crie uma senha').fill(owner.password);
    await guest.getByLabel('Confirme a senha').fill(owner.password);
    await guest.getByRole('button', { name: 'Aceitar convite' }).click();
    await expect(guest.getByText('Convite aceito')).toBeVisible();

    // A vitrine responde no subdomínio com o template escolhido.
    const visitor = await newPage(browser);
    const response = await visitor.goto(storefront(store.slug));
    expect(response?.status()).toBe(200);
    await expect(
      visitor.getByRole('heading', { name: /Acelere no elétrico/i }),
    ).toBeVisible();
    await expect(visitor.locator('html')).toHaveAttribute(
      'data-template',
      'bold',
    );
  });

  test('2. Lojista cadastra e publica um veículo que aparece na vitrine', async ({
    browser,
  }) => {
    const page = await newPage(browser);
    await login(page, STORE_ADMIN, owner.email, owner.password);
    await expect(page.getByText(store.name).first()).toBeVisible();

    await page.goto(`${STORE_ADMIN}/produtos/novo`);
    await page.getByLabel('Nome').fill(vehicle.name);
    await page.getByLabel('Marca').fill('Playwright');
    await page.getByLabel('Preço (R$)').fill('15990');
    await page.getByLabel('Autonomia (km)').fill('120');
    await page.getByRole('button', { name: 'Salvar rascunho' }).click();
    await expect(page).toHaveURL(/\/produtos\/[0-9a-f-]{36}$/);
    await expect(page.getByText('Rascunho', { exact: true })).toBeVisible();

    // Rascunho ainda não aparece na vitrine.
    const visitor = await newPage(browser);
    const draft = await visitor.goto(
      `${storefront(store.slug)}/veiculos/${vehicle.slug}`,
    );
    expect(draft?.status()).toBe(404);

    // Publicar sem fotos pede confirmação.
    page.once('dialog', (dialog) => dialog.accept());
    await page.getByRole('button', { name: 'Publicar na vitrine' }).click();
    await expect(page.getByText('Ativo', { exact: true })).toBeVisible();

    await visitor.goto(`${storefront(store.slug)}/veiculos/${vehicle.slug}`);
    await expect(
      visitor.getByRole('heading', { name: vehicle.name }),
    ).toBeVisible();
    await expect(visitor.getByText(/R\$\s?15\.990/)).toBeVisible();
    await expect(visitor.getByText('120 km')).toBeVisible();

    // Não vaza para outra loja.
    const other = await visitor.goto(
      `${storefront('volt-motos')}/veiculos/${vehicle.slug}`,
    );
    expect(other?.status()).toBe(404);
  });

  test('3. Visitante envia contato e a loja trata o lead', async ({
    browser,
  }) => {
    const visitor = await newPage(browser);
    await visitor.goto(`${storefront(store.slug)}/veiculos/${vehicle.slug}`);

    // Sem o aceite LGPD o envio é bloqueado.
    await visitor
      .getByLabel('Nome', { exact: true })
      .fill('Visitante Playwright');
    await visitor.getByLabel('Telefone / WhatsApp').fill('(11) 96666-5555');
    await visitor.getByLabel('Mensagem').fill('Quero agendar um test ride.');
    await visitor.getByRole('button', { name: 'Quero ser contatado' }).click();
    await expect(visitor.getByRole('alert')).toContainText(
      'autorizar o uso dos dados',
    );

    await visitor.getByRole('checkbox').check();
    await visitor.getByRole('button', { name: 'Quero ser contatado' }).click();
    await expect(visitor.getByRole('status')).toContainText(
      'Recebemos sua mensagem',
    );

    // A loja vê o lead, ligado ao veículo, e atualiza o status.
    const page = await newPage(browser);
    await login(page, STORE_ADMIN, owner.email, owner.password);
    await page.goto(`${STORE_ADMIN}/leads`);
    const card = page
      .locator('article')
      .filter({ hasText: 'Visitante Playwright' });
    await expect(card).toContainText(`Interesse: ${vehicle.name}`);
    await expect(card).toContainText('Quero agendar um test ride.');
    await card.getByLabel('Status').click();
    await page.getByRole('option', { name: 'Convertido', exact: true }).click();
    await expect(
      page.getByText('Visitante Playwright: Convertido'),
    ).toBeVisible();

    // O lead não aparece para outra loja.
    const volt = await newPage(browser);
    await login(volt, STORE_ADMIN, 'admin@voltmotos.test', 'showcase-dev');
    await volt.goto(`${STORE_ADMIN}/leads`);
    await expect(volt.locator('article').first()).toBeVisible();
    await expect(volt.getByText('Visitante Playwright')).toHaveCount(0);
  });
});

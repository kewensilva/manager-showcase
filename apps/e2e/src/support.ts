import { expect, type Page } from '@playwright/test';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { OUTBOX_DIR } from '../playwright.config';

export const MASTER_ADMIN = 'http://localhost:4200';
export const STORE_ADMIN = 'http://localhost:4300';
export const storefront = (slug: string) => `http://${slug}.localhost:4000`;

export const SUPER_ADMIN = {
  email: 'admin@showcase.test',
  password: 'showcase-dev',
};

/** Login pela tela compartilhada dos dois painéis. */
export async function login(
  page: Page,
  baseUrl: string,
  email: string,
  password: string,
) {
  await page.goto(`${baseUrl}/login`);
  await page.getByLabel('E-mail', { exact: true }).fill(email);
  await page.getByLabel('Senha', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page).not.toHaveURL(/\/login/);
}

/** Último e-mail gravado pela API (MAIL_OUTBOX_DIR) para o destinatário. */
export async function lastEmailTo(
  to: string,
): Promise<{ subject: string; text: string }> {
  let found: { subject: string; text: string } | undefined;
  await expect
    .poll(() => {
      let entries;
      try {
        entries = readdirSync(OUTBOX_DIR, { withFileTypes: true });
      } catch {
        return false;
      }
      const files = entries
        .filter((f) => f.isFile() && f.name.endsWith(`-${to}.json`))
        .map((f) => f.name)
        .sort();
      const last = files.at(-1);
      found = last
        ? JSON.parse(readFileSync(join(OUTBOX_DIR, last), 'utf8'))
        : undefined;
      return Boolean(found);
    })
    .toBe(true);
  return found as { subject: string; text: string };
}

/** Link do convite (`…/convite#token=…`) contido no e-mail. */
export function inviteLink(text: string): string {
  const match = /(https?:\/\/\S+\/convite#token=[\w-]+)/.exec(text);
  if (!match) throw new Error('E-mail sem link de convite');
  return match[1];
}

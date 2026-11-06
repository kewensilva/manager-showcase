import type { MailMessage } from './mail.service';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const DATE = new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC' });

function message(
  to: string,
  subject: string,
  paragraphs: string[],
  link?: { href: string; label: string },
): MailMessage {
  const text = [
    ...paragraphs,
    ...(link ? ['', `${link.label}: ${link.href}`] : []),
  ].join('\n\n');
  const html = [
    ...paragraphs.map((p) => `<p>${escapeHtml(p)}</p>`),
    ...(link
      ? [
          `<p><a href="${escapeHtml(link.href)}">${escapeHtml(link.label)}</a></p>`,
        ]
      : []),
  ].join('\n');
  return { to, subject, text, html };
}

/** Lembrete de revisão (15 dias antes e no dia). */
export function maintenanceReminderEmail(input: {
  to: string;
  customerName: string;
  storeName: string;
  vehicleName: string;
  title: string;
  dueAt: Date;
  portalUrl: string | null;
  whatsapp: string | null;
}): MailMessage {
  const first = input.customerName.split(' ')[0];
  return message(
    input.to,
    `${input.title} do seu ${input.vehicleName}`,
    [
      `Olá, ${first}!`,
      `A ${input.title.toLowerCase()} do seu ${input.vehicleName} está prevista para ${DATE.format(input.dueAt)}. Manter as revisões em dia preserva a garantia e a bateria.`,
      input.whatsapp
        ? `Para agendar, responda pelo WhatsApp da ${input.storeName}: ${input.whatsapp}.`
        : `Para agendar, fale com a ${input.storeName}.`,
    ],
    input.portalUrl
      ? { href: input.portalUrl, label: 'Pedir agendamento em Minha moto' }
      : undefined,
  );
}

/** Aviso de que a moto está pronta para retirada. */
export function serviceOrderReadyEmail(input: {
  to: string;
  customerName: string;
  storeName: string;
  number: number;
  vehicleName: string | null;
  total: string;
}): MailMessage {
  const first = input.customerName.split(' ')[0];
  return message(input.to, `OS nº ${input.number}: sua moto está pronta`, [
    `Olá, ${first}!`,
    `O serviço da OS nº ${input.number}${input.vehicleName ? ` (${input.vehicleName})` : ''} foi concluído e a moto já pode ser retirada na ${input.storeName}.`,
    `Valor total: ${input.total}.`,
  ]);
}

/** Código de acesso ao portal "Minha moto". */
export function portalCodeEmail(input: {
  to: string;
  storeName: string;
  code: string;
  minutes: number;
}): MailMessage {
  return message(input.to, `Seu código de acesso: ${input.code}`, [
    `Use o código ${input.code} para entrar em Minha moto, na ${input.storeName}.`,
    `Ele vale por ${input.minutes} minutos. Se você não pediu, ignore este e-mail.`,
  ]);
}

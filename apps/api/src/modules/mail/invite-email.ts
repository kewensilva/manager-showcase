import type { MailMessage } from './mail.service';

const ROLE_LABELS: Record<string, string> = {
  STORE_ADMIN: 'administrador(a)',
  STORE_OPERATOR: 'operador(a)',
};

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** E-mail de convite. O link leva o token no fragmento (#), fora de logs de servidor. */
export function inviteEmail(input: {
  to: string;
  link: string;
  tenantName: string | null;
  role: string | null;
  expiresInHours: number;
}): MailMessage {
  const scope = input.tenantName
    ? `da loja ${input.tenantName} como ${ROLE_LABELS[input.role ?? ''] ?? 'membro'}`
    : 'da administração da plataforma';
  const subject = input.tenantName
    ? `Convite para acessar ${input.tenantName}`
    : 'Convite para a administração da plataforma';
  const text = [
    'Olá!',
    '',
    `Você foi convidado(a) para fazer parte ${scope}.`,
    `Para aceitar, acesse o link abaixo (válido por ${input.expiresInHours} horas):`,
    '',
    input.link,
    '',
    'Se você não esperava este convite, ignore este e-mail.',
  ].join('\n');
  const html = `<p>Olá!</p>
<p>Você foi convidado(a) para fazer parte ${escapeHtml(scope)}.</p>
<p><a href="${escapeHtml(input.link)}">Aceitar convite</a> (válido por ${input.expiresInHours} horas)</p>
<p>Se você não esperava este convite, ignore este e-mail.</p>`;
  return { to: input.to, subject, text, html };
}

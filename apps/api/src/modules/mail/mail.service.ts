import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Transporter, createTransport } from 'nodemailer';
import type { Env } from '../../config/env.schema';

export interface MailMessage {
  to: string;
  subject: string;
  text: string;
  html: string;
}

/**
 * Envio de e-mails via SMTP (Mailpit em desenvolvimento). Com
 * MAIL_OUTBOX_DIR, grava cada mensagem como JSON nessa pasta em vez de enviar
 * — usado sem Docker e pelos testes de navegador (nunca em produção).
 */
@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly transporter: Transporter;
  private readonly from: string;
  private readonly outbox: string | undefined;

  constructor(config: ConfigService<Env, true>) {
    const user = config.get('SMTP_USER', { infer: true });
    this.transporter = createTransport({
      host: config.get('SMTP_HOST', { infer: true }),
      port: config.get('SMTP_PORT', { infer: true }),
      secure: config.get('SMTP_PORT', { infer: true }) === 465,
      auth: user
        ? { user, pass: config.get('SMTP_PASSWORD', { infer: true }) }
        : undefined,
    });
    this.from = config.get('MAIL_FROM', { infer: true });
    this.outbox = config.get('MAIL_OUTBOX_DIR', { infer: true });
  }

  async send(message: MailMessage): Promise<void> {
    if (this.outbox) {
      await mkdir(this.outbox, { recursive: true });
      const file = join(this.outbox, `${Date.now()}-${message.to}.json`);
      await writeFile(
        file,
        JSON.stringify({ from: this.from, ...message }, null, 2),
      );
      this.logger.log(`E-mail "${message.subject}" gravado em ${file}`);
      return;
    }
    await this.transporter.sendMail({ from: this.from, ...message });
    this.logger.log(`E-mail "${message.subject}" enviado`);
  }
}

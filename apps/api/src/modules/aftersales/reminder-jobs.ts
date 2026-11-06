import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../../config/env.schema';
import { PrismaService } from '../../database/prisma.service';
import {
  MaintenanceStatus,
  ReminderChannel,
} from '../../generated/prisma/enums';
import { maintenanceReminderEmail } from '../mail/aftersales-emails';
import { MailService } from '../mail/mail.service';
import { REMINDER_WINDOW_DAYS, reminderStage } from './maintenance.service';
import { dayOf } from './sale-plan';

const DAY = 24 * 60 * 60 * 1000;

/**
 * Tarefas do pós-venda para o agendador (todas as lojas). Idempotentes: o
 * ReminderLog garante um e-mail por revisão e etapa.
 */
@Injectable()
export class ReminderJobs {
  private readonly logger = new Logger(ReminderJobs.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly mail: MailService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  async run(): Promise<{ missed: number; emails: number }> {
    const missed = await this.markMissed();
    const emails = await this.sendEmails();
    return { missed, emails };
  }

  /** Revisões vencidas há mais de 30 dias sem serem feitas. */
  private async markMissed(): Promise<number> {
    const { count } = await this.prisma.maintenanceSchedule.updateMany({
      where: {
        status: MaintenanceStatus.PENDING,
        dueAt: { lt: new Date(dayOf(new Date()).getTime() - 30 * DAY) },
      },
      data: { status: MaintenanceStatus.MISSED },
    });
    return count;
  }

  /** E-mail 15 dias antes e no dia da revisão, para quem tem e-mail. */
  private async sendEmails(): Promise<number> {
    const today = dayOf(new Date());
    const rows = await this.prisma.maintenanceSchedule.findMany({
      where: {
        status: MaintenanceStatus.PENDING,
        dueAt: {
          gte: today,
          lte: new Date(today.getTime() + REMINDER_WINDOW_DAYS * DAY),
        },
        sale: { customer: { email: { not: null } } },
      },
      take: 500,
      include: {
        reminders: { where: { channel: ReminderChannel.EMAIL } },
        sale: {
          select: {
            vehicleName: true,
            customer: { select: { name: true, email: true } },
            tenant: {
              select: {
                name: true,
                theme: { select: { displayName: true } },
                settings: { select: { whatsappNumber: true } },
                domains: {
                  where: { isPrimary: true, status: 'ACTIVE' },
                  select: { hostname: true },
                },
              },
            },
          },
        },
      },
    });

    let sent = 0;
    for (const row of rows) {
      const dueAt = row.dueAt as Date;
      const stage = reminderStage(dueAt, today);
      if (row.reminders.some((r) => r.stage === stage)) continue;
      const { customer, tenant } = row.sale;
      try {
        await this.mail.send(
          maintenanceReminderEmail({
            to: customer.email as string,
            customerName: customer.name,
            storeName: tenant.theme?.displayName ?? tenant.name,
            vehicleName: row.sale.vehicleName,
            title: row.title,
            dueAt,
            portalUrl: this.portalUrl(tenant.domains[0]?.hostname),
            whatsapp: tenant.settings?.whatsappNumber ?? null,
          }),
        );
        await this.prisma.reminderLog.create({
          data: {
            tenantId: row.tenantId,
            scheduleId: row.id,
            channel: ReminderChannel.EMAIL,
            stage,
          },
        });
        sent++;
      } catch (error) {
        // Sem SMTP ou endereço recusado: tenta de novo na próxima execução.
        this.logger.warn(
          { err: error, scheduleId: row.id },
          'Lembrete de revisão não enviado',
        );
      }
    }
    return sent;
  }

  private portalUrl(hostname: string | undefined): string | null {
    if (!hostname) return null;
    const scheme = this.config.get('STOREFRONT_ORIGIN_SCHEME', { infer: true });
    const port = this.config.get('STOREFRONT_ORIGIN_PORT', { infer: true });
    return `${scheme}://${hostname}${port ? `:${port}` : ''}/minha-moto`;
  }
}

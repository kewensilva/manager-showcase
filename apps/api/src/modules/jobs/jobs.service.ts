import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../../config/env.schema';
import { PrismaService } from '../../database/prisma.service';
import { ReminderJobs } from '../aftersales/reminder-jobs';
import { DomainsService } from '../domains/domains.service';

export interface JobsReport {
  domains: { checked: number; activated: number };
  retention: {
    leads: number;
    events: number;
    refreshTokens: number;
    invites: number;
  };
  aftersales: { missed: number; emails: number };
}

const DAY = 24 * 60 * 60 * 1000;

function monthsAgo(months: number): Date {
  const date = new Date();
  date.setMonth(date.getMonth() - months);
  return date;
}

/**
 * Tarefas periódicas da plataforma. Rodam pelo agendador do processo
 * (JOBS_CRON) ou pela rota /internal/jobs/run (Vercel Cron). Idempotentes:
 * rodar duas vezes não causa efeito extra.
 */
@Injectable()
export class JobsService {
  private readonly logger = new Logger(JobsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly domains: DomainsService,
    private readonly reminders: ReminderJobs,
    private readonly config: ConfigService<Env, true>,
  ) {}

  async runAll(): Promise<JobsReport> {
    const domains = await this.domains.recheckPending();
    const retention = await this.applyRetention();
    const aftersales = await this.reminders.run();
    if (
      domains.checked ||
      Object.values(retention).some(Boolean) ||
      Object.values(aftersales).some(Boolean)
    ) {
      this.logger.log({ domains, retention, aftersales }, 'Jobs executados');
    }
    return { domains, retention, aftersales };
  }

  /**
   * LGPD e higiene: apaga leads e eventos da vitrine além do prazo de
   * retenção, e sessões/convites vencidos há mais de 30 dias.
   */
  async applyRetention(): Promise<JobsReport['retention']> {
    const leadLimit = monthsAgo(
      this.config.get('LEAD_RETENTION_MONTHS', { infer: true }),
    );
    const eventLimit = monthsAgo(
      this.config.get('EVENT_RETENTION_MONTHS', { infer: true }),
    );
    const staleLimit = new Date(Date.now() - 30 * DAY);

    const [leads, events, refreshTokens, invites] =
      await this.prisma.$transaction([
        this.prisma.lead.deleteMany({
          where: { createdAt: { lt: leadLimit } },
        }),
        this.prisma.storefrontEvent.deleteMany({
          where: { createdAt: { lt: eventLimit } },
        }),
        this.prisma.refreshToken.deleteMany({
          where: {
            OR: [
              { expiresAt: { lt: staleLimit } },
              { revokedAt: { lt: staleLimit } },
            ],
          },
        }),
        this.prisma.inviteToken.deleteMany({
          where: {
            acceptedAt: null,
            OR: [
              { expiresAt: { lt: staleLimit } },
              { revokedAt: { lt: staleLimit } },
            ],
          },
        }),
      ]);
    return {
      leads: leads.count,
      events: events.count,
      refreshTokens: refreshTokens.count,
      invites: invites.count,
    };
  }
}

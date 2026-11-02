import {
  Injectable,
  Logger,
  OnApplicationBootstrap,
  OnApplicationShutdown,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SchedulerRegistry } from '@nestjs/schedule';
import { CronJob } from 'cron';
import type { Env } from '../../config/env.schema';
import { DomainsService } from './domains.service';

const JOB_NAME = 'domain-verification';

/**
 * Reverifica periodicamente domínios próprios pendentes, para que a loja
 * fique ativa assim que o DNS propagar, sem o Super Admin clicar de novo.
 * Desligado em testes (NODE_ENV=test).
 */
@Injectable()
export class DomainVerificationJob
  implements OnApplicationBootstrap, OnApplicationShutdown
{
  private readonly logger = new Logger(DomainVerificationJob.name);
  private running = false;

  constructor(
    private readonly domains: DomainsService,
    private readonly scheduler: SchedulerRegistry,
    private readonly config: ConfigService<Env, true>,
  ) {}

  onApplicationBootstrap(): void {
    if (this.config.get('NODE_ENV', { infer: true }) === 'test') return;
    const cron = this.config.get('DOMAIN_VERIFICATION_CRON', { infer: true });
    const job = CronJob.from({ cronTime: cron, onTick: () => this.run() });
    this.scheduler.addCronJob(JOB_NAME, job);
    job.start();
    this.logger.log(`Reverificação de domínios agendada (${cron})`);
  }

  onApplicationShutdown(): void {
    if (this.scheduler.doesExist('cron', JOB_NAME)) {
      this.scheduler.deleteCronJob(JOB_NAME);
    }
  }

  /** Uma rodada; ignora disparos enquanto a anterior não terminou. */
  async run(): Promise<void> {
    if (this.running) return;
    this.running = true;
    try {
      const { checked, activated } = await this.domains.recheckPending();
      if (checked) {
        this.logger.log(
          `Domínios reverificados: ${checked}, ativados: ${activated}`,
        );
      }
    } catch (error) {
      this.logger.error(error);
    } finally {
      this.running = false;
    }
  }
}

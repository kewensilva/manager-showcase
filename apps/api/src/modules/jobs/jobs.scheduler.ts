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
import { JobsService } from './jobs.service';

const JOB_NAME = 'platform-jobs';

/**
 * Agenda os jobs no próprio processo (servidor tradicional). Desligado em
 * testes e com JOBS_CRON=off (serverless, onde o Vercel Cron chama a rota).
 */
@Injectable()
export class JobsScheduler
  implements OnApplicationBootstrap, OnApplicationShutdown
{
  private readonly logger = new Logger(JobsScheduler.name);
  private running = false;

  constructor(
    private readonly jobs: JobsService,
    private readonly scheduler: SchedulerRegistry,
    private readonly config: ConfigService<Env, true>,
  ) {}

  onApplicationBootstrap(): void {
    const cron = this.config.get('JOBS_CRON', { infer: true });
    if (
      this.config.get('NODE_ENV', { infer: true }) === 'test' ||
      cron === 'off'
    )
      return;
    const job = CronJob.from({ cronTime: cron, onTick: () => this.tick() });
    this.scheduler.addCronJob(JOB_NAME, job);
    job.start();
    this.logger.log(`Jobs agendados (${cron})`);
  }

  onApplicationShutdown(): void {
    if (this.scheduler.doesExist('cron', JOB_NAME)) {
      this.scheduler.deleteCronJob(JOB_NAME);
    }
  }

  /** Ignora disparos enquanto a rodada anterior não terminou. */
  private async tick(): Promise<void> {
    if (this.running) return;
    this.running = true;
    try {
      await this.jobs.runAll();
    } catch (error) {
      this.logger.error(error);
    } finally {
      this.running = false;
    }
  }
}

import { Module } from '@nestjs/common';
import { DomainsModule } from '../domains/domains.module';
import { JobsController } from './jobs.controller';
import { JobsScheduler } from './jobs.scheduler';
import { JobsService } from './jobs.service';

/** Tarefas periódicas: reverificação de domínios e retenção (LGPD). */
@Module({
  imports: [DomainsModule],
  controllers: [JobsController],
  providers: [JobsService, JobsScheduler],
})
export class JobsModule {}

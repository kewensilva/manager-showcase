import { timingSafeEqual } from 'node:crypto';
import {
  Controller,
  Get,
  Headers,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SkipThrottle } from '@nestjs/throttler';
import { Public } from '../../common/decorators/public.decorator';
import type { Env } from '../../config/env.schema';
import { JobsService } from './jobs.service';

function sameSecret(received: string, expected: string): boolean {
  const a = Buffer.from(received);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Disparo dos jobs pelo Vercel Cron (GET com "Authorization: Bearer
 * <CRON_SECRET>"). Sem CRON_SECRET configurado, a rota não existe (404).
 */
@Public()
@SkipThrottle()
@Controller('internal/jobs')
export class JobsController {
  constructor(
    private readonly jobs: JobsService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  @Get('run')
  run(@Headers('authorization') authorization?: string) {
    const secret = this.config.get('CRON_SECRET', { infer: true });
    if (!secret) throw new NotFoundException();
    const [scheme, token] = authorization?.split(' ') ?? [];
    if (scheme !== 'Bearer' || !token || !sameSecret(token, secret)) {
      throw new UnauthorizedException();
    }
    return this.jobs.runAll();
  }
}

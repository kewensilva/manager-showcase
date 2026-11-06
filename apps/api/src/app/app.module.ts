import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ScheduleModule } from '@nestjs/schedule';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import type { Request } from 'express';
import { ClsModule, ClsService } from 'nestjs-cls';
import { LoggerModule } from 'nestjs-pino';
import type { RequestContext } from '../common/context/request-context';
import { Env, validateEnv } from '../config/env.schema';
import { DatabaseModule } from '../database/database.module';
import { AdminModule } from '../modules/admin/admin.module';
import { AftersalesModule } from '../modules/aftersales/aftersales.module';
import { AuditModule } from '../modules/audit/audit.module';
import { AuthModule } from '../modules/auth/auth.module';
import { DomainsModule } from '../modules/domains/domains.module';
import { HealthModule } from '../modules/health/health.module';
import { InvitesModule } from '../modules/invites/invites.module';
import { JobsModule } from '../modules/jobs/jobs.module';
import { MailModule } from '../modules/mail/mail.module';
import { PublicModule } from '../modules/public/public.module';
import { StorageModule } from '../modules/storage/storage.module';
import { StoreModule } from '../modules/store/store.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      validate: validateEnv,
    }),
    LoggerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        pinoHttp: {
          level: config.get('LOG_LEVEL', { infer: true }),
          redact: ['req.headers.authorization', 'req.headers.cookie'],
          transport:
            config.get('NODE_ENV', { infer: true }) === 'development'
              ? { target: 'pino-pretty', options: { singleLine: true } }
              : undefined,
        },
      }),
    }),
    ClsModule.forRoot({
      global: true,
      middleware: {
        mount: true,
        setup: (cls: ClsService<RequestContext>, req: Request) => {
          cls.set('ip', req.ip);
          cls.set('userAgent', req.headers['user-agent']);
        },
      },
    }),
    ThrottlerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        throttlers: [
          {
            name: 'default',
            ttl: 60_000,
            limit: config.get('RATE_LIMIT_PER_MINUTE', { infer: true }),
          },
        ],
        skipIf: () => config.get('NODE_ENV', { infer: true }) === 'test',
      }),
    }),
    ScheduleModule.forRoot(),
    DatabaseModule,
    AuditModule,
    MailModule,
    StorageModule,
    HealthModule,
    AuthModule,
    InvitesModule,
    StoreModule,
    AftersalesModule,
    AdminModule,
    DomainsModule,
    JobsModule,
    PublicModule,
  ],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}

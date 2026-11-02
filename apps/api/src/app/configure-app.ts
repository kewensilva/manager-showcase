import { INestApplication, ValidationPipe } from '@nestjs/common';
import type { Express } from 'express';
import { ConfigService } from '@nestjs/config';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { AllExceptionsFilter } from '../common/filters/all-exceptions.filter';
import { clientIpMiddleware } from '../common/middleware/client-ip.middleware';
import type { Env } from '../config/env.schema';

/** Configuração global da aplicação, compartilhada por main.ts e testes e2e. */
export function configureApp(app: INestApplication): void {
  const config = app.get<ConfigService<Env, true>>(ConfigService);

  // IP real do visitante (rate limit, auditoria) quando atrás do SSR/proxy.
  (app.getHttpAdapter().getInstance() as Express).set(
    'trust proxy',
    config.get('TRUST_PROXY', { infer: true }),
  );
  app.use(
    clientIpMiddleware(config.get('INTERNAL_API_SECRET', { infer: true })),
  );
  // A API só devolve JSON: CSP restritiva e nada de frames.
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] },
      },
      crossOriginResourcePolicy: { policy: 'same-site' },
    }),
  );
  app.setGlobalPrefix('api');
  app.enableShutdownHooks();
  app.use(cookieParser());
  app.enableCors({
    origin: config.get('CORS_ORIGINS', { infer: true }),
    credentials: true,
  });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.useGlobalFilters(new AllExceptionsFilter());
}

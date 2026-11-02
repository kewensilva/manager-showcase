/**
 * Entrada da API como função serverless (Vercel). A aplicação Nest é criada
 * uma vez por instância e reaproveitada entre requisições; `main.ts` continua
 * sendo a entrada de servidor tradicional.
 */
import type { IncomingMessage, ServerResponse } from 'node:http';
import { NestFactory } from '@nestjs/core';
import { Logger } from 'nestjs-pino';
import { AppModule } from './app/app.module';
import { configureApp } from './app/configure-app';

type RequestListener = (req: IncomingMessage, res: ServerResponse) => void;

let server: Promise<RequestListener> | undefined;

async function bootstrap(): Promise<RequestListener> {
  // O Nest cria a instância do Express na versão que ele usa.
  const app = await NestFactory.create(AppModule, { bufferLogs: true });
  app.useLogger(app.get(Logger));
  configureApp(app);
  await app.init();
  return app.getHttpAdapter().getInstance() as RequestListener;
}

export default async function handler(
  req: IncomingMessage,
  res: ServerResponse,
): Promise<void> {
  server ??= bootstrap().catch((error: unknown) => {
    // Falha na inicialização (ex.: variável de ambiente inválida): tenta de
    // novo na próxima requisição em vez de ficar quebrado para sempre.
    server = undefined;
    throw error;
  });
  (await server)(req, res);
}

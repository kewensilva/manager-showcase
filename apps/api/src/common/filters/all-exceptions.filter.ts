import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { Prisma } from '../../generated/prisma/client';

/** Erros esperados do Prisma traduzidos para HTTP (sem expor detalhes). */
const PRISMA_ERRORS: Record<string, [HttpStatus, string, string]> = {
  // Registro não encontrado (inclui registros de outra loja, filtrados pelo escopo).
  P2025: [HttpStatus.NOT_FOUND, 'Not Found', 'Registro não encontrado'],
  P2002: [HttpStatus.CONFLICT, 'Conflict', 'Registro duplicado'],
  P2003: [HttpStatus.CONFLICT, 'Conflict', 'Registro relacionado inválido'],
};

interface ErrorBody {
  statusCode: number;
  error: string;
  message: string | string[];
  path: string;
  timestamp: string;
}

/**
 * Padroniza o corpo de erro da API e evita vazar detalhes internos
 * (stack, mensagens do Prisma etc.) em erros não tratados.
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message: string | string[] = 'Internal server error';
    let error = 'Internal Server Error';

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const res = exception.getResponse();
      if (typeof res === 'string') {
        message = res;
        error = exception.name;
      } else {
        const body = res as { message?: string | string[]; error?: string };
        message = body.message ?? exception.message;
        error = body.error ?? exception.name;
      }
    } else if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      const mapped = PRISMA_ERRORS[exception.code];
      if (mapped) {
        [status, error, message] = mapped;
      } else {
        this.logger.error(exception);
      }
    } else {
      this.logger.error(exception);
    }

    const body: ErrorBody = {
      statusCode: status,
      error,
      message,
      path: request.url,
      timestamp: new Date().toISOString(),
    };
    response.status(status).json(body);
  }
}

import { HttpErrorResponse } from '@angular/common/http';

/** Mensagem legível de um erro da API (formato padrão do AllExceptionsFilter). */
export function errorMessage(
  error: unknown,
  fallback = 'Não foi possível concluir a operação.',
): string {
  if (error instanceof HttpErrorResponse) {
    if (error.status === 0) return 'Sem conexão com o servidor.';
    const message = (error.error as { message?: unknown } | null)?.message;
    if (Array.isArray(message)) return message.join('. ');
    if (typeof message === 'string') return message;
  }
  return fallback;
}

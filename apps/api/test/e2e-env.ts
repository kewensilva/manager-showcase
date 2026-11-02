import { config } from 'dotenv';
import { resolve } from 'node:path';

const workspaceRoot = resolve(__dirname, '../../..');

/** Carrega o .env (se existir) sem sobrescrever variáveis já definidas. */
config({ path: resolve(workspaceRoot, '.env'), quiet: true });

/**
 * Banco dos testes e2e. Exige variável dedicada para nunca apagar o banco de
 * desenvolvimento por engano.
 */
export function e2eDatabaseUrl(): string {
  const url = process.env['E2E_DATABASE_URL'];
  if (!url) {
    throw new Error(
      'Defina E2E_DATABASE_URL (banco descartável: é recriado a cada execução).',
    );
  }
  if (url === process.env['DATABASE_URL']) {
    throw new Error('E2E_DATABASE_URL não pode ser igual a DATABASE_URL.');
  }
  return url;
}

export { workspaceRoot };

import { createHash, randomBytes } from 'node:crypto';
import { hash, verify } from '@node-rs/argon2';

/** Token opaco aleatório (refresh, convite), seguro para URL. */
export function generateToken(): string {
  return randomBytes(32).toString('base64url');
}

/** Hash usado para guardar tokens opacos; o valor em claro nunca é salvo. */
export function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

export function hashPassword(password: string): Promise<string> {
  return hash(password);
}

// Hash fixo para manter o tempo de resposta igual quando o usuário não existe.
let dummyHash: Promise<string> | undefined;

/**
 * Compara a senha com o hash. Sem hash (usuário inexistente ou convite não
 * aceito) executa a verificação contra um hash fictício e retorna false,
 * evitando enumeração de e-mails pelo tempo de resposta.
 */
export async function verifyPassword(
  passwordHash: string | null | undefined,
  password: string,
): Promise<boolean> {
  if (!passwordHash) {
    dummyHash ??= hash('dummy-password-for-timing');
    await verify(await dummyHash, password).catch(() => false);
    return false;
  }
  return verify(passwordHash, password).catch(() => false);
}

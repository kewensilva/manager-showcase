import { Logger } from '@nestjs/common';
import { SslProvisioner } from './ssl-provisioner';

export interface VercelOptions {
  token: string;
  /** Projeto da vitrine (storefront) na Vercel: id ou nome. */
  projectId: string;
  teamId?: string;
  /** Substituível nos testes. */
  fetch?: typeof fetch;
}

const API = 'https://api.vercel.com';

/**
 * Domínios próprios na Vercel: adicionar o domínio ao projeto da vitrine faz
 * a Vercel emitir e renovar o certificado sozinha. Remove ao excluir.
 * Docs: https://vercel.com/docs/rest-api/endpoints/projects#add-a-domain-to-a-project
 */
export class VercelSslProvisioner extends SslProvisioner {
  private readonly logger = new Logger('VercelSslProvisioner');
  private readonly http: typeof fetch;

  constructor(private readonly options: VercelOptions) {
    super();
    this.http = options.fetch ?? fetch;
  }

  async provision(hostname: string): Promise<void> {
    const response = await this.call(
      'POST',
      `/v10/projects/${encodeURIComponent(this.options.projectId)}/domains`,
      { name: hostname },
    );
    if (response.ok) {
      const body = (await response.json()) as { verified?: boolean };
      if (body.verified === false) {
        // A Vercel pede verificação própria quando o domínio já é usado em
        // outra conta; o certificado sai depois que o dono resolver.
        this.logger.warn(
          `${hostname} adicionado à Vercel, aguardando verificação dela`,
        );
      }
      return;
    }
    const error = await this.error(response);
    // Já está no projeto: nada a fazer (ex.: nova tentativa após falha).
    if (
      response.status === 409 &&
      error.code === 'domain_already_in_use_by_project'
    )
      return;
    throw new Error(error.message);
  }

  async release(hostname: string): Promise<void> {
    const response = await this.call(
      'DELETE',
      `/v9/projects/${encodeURIComponent(this.options.projectId)}/domains/${encodeURIComponent(hostname)}`,
    );
    if (response.ok || response.status === 404) return;
    throw new Error((await this.error(response)).message);
  }

  private call(
    method: string,
    path: string,
    body?: unknown,
  ): Promise<Response> {
    const url = new URL(path, API);
    if (this.options.teamId)
      url.searchParams.set('teamId', this.options.teamId);
    return this.http(url, {
      method,
      headers: {
        Authorization: `Bearer ${this.options.token}`,
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  }

  private async error(
    response: Response,
  ): Promise<{ code?: string; message: string }> {
    const body = (await response.json().catch(() => ({}))) as {
      error?: { code?: string; message?: string };
    };
    return {
      code: body.error?.code,
      message: `Vercel ${response.status}: ${body.error?.message ?? response.statusText}`,
    };
  }
}

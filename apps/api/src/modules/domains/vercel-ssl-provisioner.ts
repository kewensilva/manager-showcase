import { SslProvisioner } from './ssl-provisioner';

interface ProjectDomain {
  verified?: boolean;
  verification?: { type: string; domain: string; value: string }[];
}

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
  private readonly http: typeof fetch;

  constructor(private readonly options: VercelOptions) {
    super();
    this.http = options.fetch ?? fetch;
  }

  /**
   * Só retorna quando o endereço de fato abre: está no projeto, a Vercel o
   * aceitou e o DNS aponta para ela. Senão lança o que falta.
   */
  async provision(hostname: string): Promise<void> {
    await this.addToProject(hostname);
    await this.ensureVerified(hostname);
    await this.ensurePointing(hostname);
  }

  private async addToProject(hostname: string): Promise<void> {
    const response = await this.call(
      'POST',
      `/v10/projects/${this.project}/domains`,
      { name: hostname },
    );
    if (response.ok) return;
    const error = await this.error(response);
    // Já está no projeto: nada a fazer (ex.: nova tentativa após falha).
    if (
      response.status === 409 &&
      error.code === 'domain_already_in_use_by_project'
    )
      return;
    throw new Error(error.message);
  }

  /** Domínio já usado em outra conta: a Vercel pede um TXT próprio dela. */
  private async ensureVerified(hostname: string): Promise<void> {
    const path = `/v9/projects/${this.project}/domains/${encodeURIComponent(hostname)}`;
    const domain = await this.json<ProjectDomain>(await this.call('GET', path));
    if (domain.verified !== false) return;

    const retry = await this.call('POST', `${path}/verify`);
    if (retry.ok && ((await retry.json()) as ProjectDomain).verified) return;

    const record = domain.verification?.[0];
    throw new Error(
      record
        ? `a Vercel pede mais um registro: ${record.type} ${record.domain} com o valor ${record.value}`
        : 'a Vercel ainda não verificou o domínio',
    );
  }

  private async ensurePointing(hostname: string): Promise<void> {
    const config = await this.json<{ misconfigured?: boolean }>(
      await this.call(
        'GET',
        `/v6/domains/${encodeURIComponent(hostname)}/config?projectIdOrName=${this.project}`,
      ),
    );
    if (config.misconfigured) {
      throw new Error(
        'o endereço ainda não aponta para a plataforma (confira o registro CNAME ou A e aguarde a propagação)',
      );
    }
  }

  private async json<T>(response: Response): Promise<T> {
    if (!response.ok) throw new Error((await this.error(response)).message);
    return (await response.json()) as T;
  }

  private get project(): string {
    return encodeURIComponent(this.options.projectId);
  }

  async release(hostname: string): Promise<void> {
    const response = await this.call(
      'DELETE',
      `/v9/projects/${this.project}/domains/${encodeURIComponent(hostname)}`,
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

import { Injectable, Logger } from '@nestjs/common';

/**
 * Emissão de SSL para domínios próprios. A integração concreta (Caddy
 * on-demand, Cloudflare for SaaS…) ainda não foi escolhida; esta interface
 * isola a decisão. Ver docs/04-architecture/multi-domain.md.
 *
 * Emissores "sob demanda" (Caddy) não precisam de `provision`: perguntam a
 * `GET /api/internal/domains/allowed?domain=…` antes de emitir.
 */
export abstract class SslProvisioner {
  /** Chamado quando um domínio próprio passa a ACTIVE. */
  abstract provision(hostname: string): Promise<void>;
  /** Chamado quando um domínio próprio é removido. */
  abstract release(hostname: string): Promise<void>;
}

/** Padrão enquanto não há emissor configurado: só registra no log. */
@Injectable()
export class NoopSslProvisioner extends SslProvisioner {
  private readonly logger = new Logger('SslProvisioner');

  async provision(hostname: string): Promise<void> {
    this.logger.log(
      `SSL não configurado: ${hostname} ficou ativo sem emissão de certificado`,
    );
  }

  async release(hostname: string): Promise<void> {
    this.logger.log(`SSL não configurado: nada a liberar para ${hostname}`);
  }
}

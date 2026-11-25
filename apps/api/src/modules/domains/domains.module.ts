import { Logger, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../../config/env.schema';
import { DnsResolver, NodeDnsResolver } from './dns-resolver';
import {
  AdminDomainsController,
  InternalDomainsController,
} from './domains.controller';
import { DomainsService } from './domains.service';
import {
  NoopSslProvisioner,
  SslProvisioner,
  UnconfiguredSslProvisioner,
} from './ssl-provisioner';
import { VercelSslProvisioner } from './vercel-ssl-provisioner';

/**
 * Vercel quando configurada. Sem credencial: recusa se as lojas apontam para a
 * Vercel; senão (desenvolvimento, VPS com Caddy) só registra no log.
 */
function sslProvisionerFactory(
  config: ConfigService<Env, true>,
): SslProvisioner {
  const token = config.get('VERCEL_TOKEN', { infer: true });
  const projectId = config.get('VERCEL_STOREFRONT_PROJECT_ID', { infer: true });
  if (token && projectId) {
    return new VercelSslProvisioner({
      token,
      projectId,
      teamId: config.get('VERCEL_TEAM_ID', { infer: true }),
    });
  }
  const target = config.get('STOREFRONT_CNAME_TARGET', { infer: true });
  if (target?.endsWith('vercel-dns.com')) {
    new Logger('DomainsModule').warn(
      'VERCEL_TOKEN/VERCEL_STOREFRONT_PROJECT_ID ausentes: domínios próprios não serão ativados',
    );
    return new UnconfiguredSslProvisioner();
  }
  return new NoopSslProvisioner();
}

/** Domínios próprios: verificação DNS, domínio principal e SSL. */
@Module({
  controllers: [AdminDomainsController, InternalDomainsController],
  providers: [
    DomainsService,
    { provide: DnsResolver, useClass: NodeDnsResolver },
    {
      provide: SslProvisioner,
      inject: [ConfigService],
      useFactory: sslProvisionerFactory,
    },
  ],
  exports: [DomainsService],
})
export class DomainsModule {}

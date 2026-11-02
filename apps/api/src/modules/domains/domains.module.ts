import { Module } from '@nestjs/common';
import { DnsResolver, NodeDnsResolver } from './dns-resolver';
import { DomainVerificationJob } from './domain-verification.job';
import {
  AdminDomainsController,
  InternalDomainsController,
} from './domains.controller';
import { DomainsService } from './domains.service';
import { NoopSslProvisioner, SslProvisioner } from './ssl-provisioner';

/** Domínios próprios: verificação DNS, domínio principal e SSL. */
@Module({
  controllers: [AdminDomainsController, InternalDomainsController],
  providers: [
    DomainsService,
    DomainVerificationJob,
    { provide: DnsResolver, useClass: NodeDnsResolver },
    { provide: SslProvisioner, useClass: NoopSslProvisioner },
  ],
  exports: [DomainsService],
})
export class DomainsModule {}

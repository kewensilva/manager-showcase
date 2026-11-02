import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { PlatformAdmin } from '../../common/decorators/platform-admin.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { Audited } from '../audit/audited.decorator';
import { DomainsService } from './domains.service';
import { AddDomainDto } from './dto/domain.dto';

const domainAudit = (action: string) => ({
  action,
  entityType: 'TenantDomain',
  entityIdParam: 'domainId',
  tenantIdParam: 'tenantId',
});

/** Domínios de uma loja, na visão do Super Admin. */
@PlatformAdmin()
@Controller('admin/tenants/:tenantId/domains')
export class AdminDomainsController {
  constructor(private readonly domains: DomainsService) {}

  @Get()
  list(@Param('tenantId', ParseUUIDPipe) tenantId: string) {
    return this.domains.list(tenantId);
  }

  @Post()
  @Audited({
    action: 'domain.add',
    entityType: 'TenantDomain',
    entityIdFromResult: true,
    tenantIdParam: 'tenantId',
    includeBody: true,
  })
  add(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Body() dto: AddDomainDto,
  ) {
    return this.domains.add(tenantId, dto.hostname);
  }

  /** Confere o registro TXT agora (auditado pelo serviço). */
  @Post(':domainId/verify')
  @HttpCode(HttpStatus.OK)
  verify(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('domainId', ParseUUIDPipe) domainId: string,
  ) {
    return this.domains.verify(tenantId, domainId);
  }

  @Post(':domainId/primary')
  @HttpCode(HttpStatus.OK)
  @Audited(domainAudit('domain.primary.update'))
  setPrimary(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('domainId', ParseUUIDPipe) domainId: string,
  ) {
    return this.domains.setPrimary(tenantId, domainId);
  }

  @Delete(':domainId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Audited(domainAudit('domain.remove'))
  remove(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('domainId', ParseUUIDPipe) domainId: string,
  ) {
    return this.domains.remove(tenantId, domainId);
  }
}

/**
 * Consulta para emissores de SSL sob demanda (ex.: `ask` do Caddy): 200 se o
 * domínio pode receber certificado, 404 caso contrário. Só revela se um
 * hostname é uma vitrine publicada — informação já pública.
 */
@Public()
@Controller('internal/domains')
export class InternalDomainsController {
  constructor(private readonly domains: DomainsService) {}

  @Get('allowed')
  async allowed(@Query('domain') domain?: string) {
    if (!domain || !(await this.domains.isServable(domain))) {
      throw new NotFoundException('Domínio não atendido');
    }
    return { allowed: true };
  }
}

import { randomBytes } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  normalizeHostname,
  registrableDomain,
} from '@manager-showcase/shared/contracts';
import type { Env } from '../../config/env.schema';
import { PrismaService } from '../../database/prisma.service';
import {
  DomainStatus,
  DomainType,
  StorefrontStatus,
  TenantStatus,
} from '../../generated/prisma/enums';
import { AuditService } from '../audit/audit.service';
import { DnsResolver } from './dns-resolver';
import { SslProvisioner } from './ssl-provisioner';

/** Prefixo do registro TXT de verificação: `_showcase-verify.<domínio>`. */
export const VERIFY_RECORD_PREFIX = '_showcase-verify';
const TOKEN_PREFIX = 'showcase-verify=';

/** Um registro a criar: `name` completo e `host` (parte antes da zona). */
export interface DnsRecord {
  type: 'TXT' | 'CNAME' | 'A';
  name: string;
  host: string;
  value: string;
}

export interface DnsInstructions {
  /** Zona de DNS onde os registros são criados (ex.: `loja.com.br`). */
  zone: string;
  /** Prova de posse. */
  txt: DnsRecord;
  /** Aponta o endereço para a plataforma: CNAME, ou A no domínio raiz. */
  target: DnsRecord;
}

/**
 * Domínios das lojas. Subdomínios da plataforma nascem ativos; domínios
 * próprios provam a posse por um registro TXT antes de servir a vitrine.
 *
 * Código de plataforma (Super Admin e job): usa o PrismaService sem escopo e
 * sempre filtra pelo tenant explicitamente.
 */
@Injectable()
export class DomainsService {
  private readonly logger = new Logger(DomainsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly dns: DnsResolver,
    private readonly ssl: SslProvisioner,
    private readonly audit: AuditService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  async list(tenantId: string) {
    const domains = await this.prisma.tenantDomain.findMany({
      where: { tenantId },
      orderBy: [{ isPrimary: 'desc' }, { createdAt: 'asc' }],
    });
    return domains.map((domain) => ({
      ...domain,
      dns: domain.type === DomainType.CUSTOM ? this.instructions(domain) : null,
    }));
  }

  /** Cadastra um domínio próprio (PENDING) e devolve as instruções de DNS. */
  async add(tenantId: string, rawHostname: string) {
    const hostname = normalizeHostname(
      rawHostname.replace(/^https?:\/\//i, '').replace(/\/.*$/, ''),
    );
    if (!hostname || !hostname.includes('.')) {
      throw new BadRequestException(
        'Informe um domínio válido, ex.: www.minhaloja.com.br',
      );
    }
    const base = this.config.get('PLATFORM_BASE_DOMAIN', { infer: true });
    if (hostname === base || hostname.endsWith(`.${base}`)) {
      throw new BadRequestException(
        `Subdomínios de ${base} são da plataforma; use um domínio próprio`,
      );
    }
    const taken = await this.prisma.tenantDomain.findUnique({
      where: { hostname },
      select: { tenantId: true },
    });
    if (taken) {
      throw new ConflictException(
        taken.tenantId === tenantId
          ? 'Este domínio já está cadastrado nesta loja'
          : 'Este domínio já está em uso por outra loja',
      );
    }

    const domain = await this.prisma.tenantDomain.create({
      data: {
        tenantId,
        hostname,
        type: DomainType.CUSTOM,
        status: DomainStatus.PENDING,
        verificationToken: `${TOKEN_PREFIX}${randomBytes(16).toString('hex')}`,
      },
    });
    return { ...domain, dns: this.instructions(domain) };
  }

  /**
   * Confere o TXT agora. Sucesso → ACTIVE (e pede o SSL); falha → FAILED com
   * o motivo, podendo tentar de novo depois.
   */
  async verify(tenantId: string, domainId: string) {
    const domain = await this.findCustom(tenantId, domainId);
    if (domain.status === DomainStatus.SUSPENDED) {
      throw new BadRequestException(
        'Domínio suspenso; reative antes de verificar',
      );
    }
    await this.check(domain, 'manual');
    return this.get(tenantId, domainId);
  }

  /** Define o domínio principal (URL canônica da vitrine). */
  async setPrimary(tenantId: string, domainId: string) {
    const domain = await this.prisma.tenantDomain.findFirst({
      where: { id: domainId, tenantId },
    });
    if (!domain) throw new NotFoundException('Domínio não encontrado');
    if (domain.status !== DomainStatus.ACTIVE) {
      throw new BadRequestException('Só um domínio ativo pode ser o principal');
    }
    await this.prisma.$transaction([
      this.prisma.tenantDomain.updateMany({
        where: { tenantId, isPrimary: true },
        data: { isPrimary: false },
      }),
      this.prisma.tenantDomain.update({
        where: { id: domainId },
        data: { isPrimary: true },
      }),
    ]);
    return this.list(tenantId);
  }

  /** Remove um domínio próprio que não seja o principal. */
  async remove(tenantId: string, domainId: string) {
    const domain = await this.findCustom(tenantId, domainId);
    if (domain.isPrimary) {
      throw new BadRequestException(
        'Defina outro domínio como principal antes de remover',
      );
    }
    await this.prisma.tenantDomain.delete({ where: { id: domainId } });
    await this.ssl.release(domain.hostname);
  }

  /**
   * Reverificação automática: domínios próprios pendentes ou com falha,
   * cadastrados dentro da janela configurada.
   */
  async recheckPending(): Promise<{ checked: number; activated: number }> {
    const hours = this.config.get('DOMAIN_VERIFICATION_WINDOW_HOURS', {
      infer: true,
    });
    const pending = await this.prisma.tenantDomain.findMany({
      where: {
        type: DomainType.CUSTOM,
        status: {
          in: [
            DomainStatus.PENDING,
            DomainStatus.VERIFYING,
            DomainStatus.FAILED,
          ],
        },
        createdAt: { gte: new Date(Date.now() - hours * 60 * 60 * 1000) },
      },
      take: 200,
    });
    let activated = 0;
    for (const domain of pending) {
      if ((await this.check(domain, 'job')) === DomainStatus.ACTIVE)
        activated++;
    }
    return { checked: pending.length, activated };
  }

  /**
   * O emissor de SSL sob demanda pergunta se pode emitir para o hostname:
   * só domínios ativos de lojas ativas com vitrine publicada.
   */
  async isServable(rawHostname: string): Promise<boolean> {
    const hostname = normalizeHostname(rawHostname);
    if (!hostname) return false;
    const domain = await this.prisma.tenantDomain.findUnique({
      where: { hostname },
      select: {
        status: true,
        tenant: {
          select: { status: true, storefront: { select: { status: true } } },
        },
      },
    });
    return (
      domain?.status === DomainStatus.ACTIVE &&
      domain.tenant.status === TenantStatus.ACTIVE &&
      domain.tenant.storefront?.status === StorefrontStatus.PUBLISHED
    );
  }

  private async get(tenantId: string, domainId: string) {
    const domain = await this.findCustom(tenantId, domainId);
    return { ...domain, dns: this.instructions(domain) };
  }

  private async findCustom(tenantId: string, domainId: string) {
    const domain = await this.prisma.tenantDomain.findFirst({
      where: { id: domainId, tenantId },
    });
    if (!domain) throw new NotFoundException('Domínio não encontrado');
    if (domain.type !== DomainType.CUSTOM) {
      throw new BadRequestException(
        'O subdomínio da plataforma não pode ser alterado',
      );
    }
    return domain;
  }

  /**
   * Consulta o TXT e grava o resultado. Verificações manuais são sempre
   * auditadas; as do job, só quando o status muda (sem autor).
   */
  private async check(
    domain: {
      id: string;
      tenantId: string;
      hostname: string;
      verificationToken: string | null;
      status: DomainStatus;
    },
    source: 'manual' | 'job',
  ): Promise<DomainStatus> {
    await this.prisma.tenantDomain.update({
      where: { id: domain.id },
      data: { status: DomainStatus.VERIFYING },
    });

    let failureReason: string | null = null;
    try {
      const values = await this.dns.txt(
        `${VERIFY_RECORD_PREFIX}.${domain.hostname}`,
      );
      if (!values.includes(domain.verificationToken ?? '')) {
        failureReason = values.length
          ? 'Registro TXT encontrado, mas com valor diferente do esperado'
          : 'Registro TXT de verificação não encontrado';
      }
    } catch (error) {
      this.logger.warn(
        `Falha na consulta DNS de ${domain.hostname}: ${String(error)}`,
      );
      failureReason = 'Não foi possível consultar o DNS agora; tente novamente';
    }

    // TXT ok: o domínio só serve a vitrine depois que a hospedagem o aceita
    // (SSL). Se ela recusar, fica FAILED e o job tenta de novo.
    if (!failureReason && domain.status !== DomainStatus.ACTIVE) {
      try {
        await this.ssl.provision(domain.hostname);
      } catch (error) {
        this.logger.warn(
          `Provisionamento de ${domain.hostname} falhou: ${String(error)}`,
        );
        failureReason = `Posse confirmada (TXT ok), mas o endereço ainda não foi ativado: ${(error as Error).message}`;
      }
    }

    const status = failureReason ? DomainStatus.FAILED : DomainStatus.ACTIVE;
    await this.prisma.tenantDomain.update({
      where: { id: domain.id },
      data: {
        status,
        failureReason,
        lastCheckedAt: new Date(),
        ...(status === DomainStatus.ACTIVE ? { verifiedAt: new Date() } : {}),
      },
    });

    const changed = status !== domain.status;
    if (source === 'manual' || changed) {
      await this.audit.record({
        action:
          status === DomainStatus.ACTIVE
            ? 'domain.verify.success'
            : 'domain.verify.failure',
        entityType: 'TenantDomain',
        entityId: domain.id,
        tenantId: domain.tenantId,
        ...(source === 'job' ? { actorUserId: null } : {}),
        metadata: {
          hostname: domain.hostname,
          ...(failureReason ? { failureReason } : {}),
        },
      });
    }
    return status;
  }

  private instructions(domain: {
    hostname: string;
    verificationToken: string | null;
  }): DnsInstructions {
    const { hostname } = domain;
    const zone = registrableDomain(hostname);
    const record = (
      type: DnsRecord['type'],
      name: string,
      value: string,
    ): DnsRecord => ({
      type,
      name,
      host: name === zone ? '' : name.slice(0, -(zone.length + 1)),
      value,
    });

    // O domínio raiz não aceita CNAME na maioria dos provedores: usa A.
    const apexIp = this.config.get('STOREFRONT_APEX_IP', { infer: true });
    const cname =
      this.config.get('STOREFRONT_CNAME_TARGET', { infer: true }) ??
      `vitrines.${this.config.get('PLATFORM_BASE_DOMAIN', { infer: true })}`;

    return {
      zone,
      txt: record(
        'TXT',
        `${VERIFY_RECORD_PREFIX}.${hostname}`,
        domain.verificationToken ?? '',
      ),
      target:
        hostname === zone && apexIp
          ? record('A', hostname, apexIp)
          : record('CNAME', hostname, cname),
    };
  }
}

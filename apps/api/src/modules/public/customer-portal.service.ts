import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import {
  createHash,
  randomBytes,
  randomInt,
  timingSafeEqual,
} from 'node:crypto';
import { TenantPrismaService } from '../../database/tenant-prisma.service';
import { Prisma } from '../../generated/prisma/client';
import { MaintenanceStatus } from '../../generated/prisma/enums';
import { orderTotal } from '../aftersales/service-orders.service';
import { portalCodeEmail } from '../mail/aftersales-emails';
import { MailService } from '../mail/mail.service';

export const CODE_TTL_MINUTES = 10;
export const MAX_CODE_ATTEMPTS = 5;
export const SESSION_DAYS = 30;
/** Intervalo mínimo entre dois códigos para o mesmo cliente. */
const RESEND_SECONDS = 60;

const sha256 = (value: string) =>
  createHash('sha256').update(value).digest('hex');
export const hashCode = (customerId: string, code: string) =>
  sha256(`${customerId}:${code}`);
export const hashToken = (token: string) => sha256(token);

function sameHash(a: string, b: string): boolean {
  const left = Buffer.from(a, 'hex');
  const right = Buffer.from(b, 'hex');
  return left.length === right.length && timingSafeEqual(left, right);
}

/**
 * Portal "Minha moto": acesso por CPF + código enviado ao e-mail cadastrado,
 * e o que o cliente vê das próprias motos. Tudo no tenant do hostname
 * (cliente com escopo): um CPF de outra loja simplesmente não existe aqui.
 */
@Injectable()
export class CustomerPortalService {
  private readonly logger = new Logger(CustomerPortalService.name);

  constructor(
    private readonly db: TenantPrismaService,
    private readonly mail: MailService,
  ) {}

  /**
   * Envia o código. A resposta é sempre a mesma, exista ou não o CPF, para
   * não revelar quem é cliente da loja.
   */
  async requestCode(document: string): Promise<void> {
    const customer = await this.db.client.customer.findFirst({
      where: { document },
      select: { id: true, email: true },
    });
    if (!customer?.email) return;
    const recent = await this.db.client.customerAccessCode.findFirst({
      where: {
        customerId: customer.id,
        createdAt: { gt: new Date(Date.now() - RESEND_SECONDS * 1000) },
      },
      select: { id: true },
    });
    if (recent) return;

    const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
    await this.db.client.customerAccessCode.create({
      data: {
        customerId: customer.id,
        codeHash: hashCode(customer.id, code),
        expiresAt: new Date(Date.now() + CODE_TTL_MINUTES * 60_000),
      } as Prisma.CustomerAccessCodeUncheckedCreateInput,
    });
    const store = await this.db.client.tenant.findFirstOrThrow({
      select: { name: true, theme: { select: { displayName: true } } },
    });
    try {
      await this.mail.send(
        portalCodeEmail({
          to: customer.email,
          storeName: store.theme?.displayName ?? store.name,
          code,
          minutes: CODE_TTL_MINUTES,
        }),
      );
    } catch (error) {
      this.logger.warn({ err: error }, 'Código do portal não enviado');
    }
  }

  /** Confere o código mais recente e abre a sessão do cliente. */
  async verify(
    document: string,
    code: string,
  ): Promise<{ token: string; expiresAt: Date }> {
    const invalid = () =>
      new BadRequestException('Código inválido ou expirado');
    const customer = await this.db.client.customer.findFirst({
      where: { document },
      select: { id: true },
    });
    if (!customer) throw invalid();
    const access = await this.db.client.customerAccessCode.findFirst({
      where: { customerId: customer.id, usedAt: null },
      orderBy: { createdAt: 'desc' },
    });
    if (
      !access ||
      access.expiresAt < new Date() ||
      access.attempts >= MAX_CODE_ATTEMPTS
    ) {
      throw invalid();
    }
    if (!sameHash(access.codeHash, hashCode(customer.id, code))) {
      await this.db.client.customerAccessCode.update({
        where: { id: access.id },
        data: { attempts: { increment: 1 } },
      });
      throw invalid();
    }
    const token = randomBytes(32).toString('base64url');
    const expiresAt = new Date(Date.now() + SESSION_DAYS * 86_400_000);
    await this.db.client.$transaction([
      this.db.client.customerAccessCode.update({
        where: { id: access.id },
        data: { usedAt: new Date() },
      }),
      this.db.client.customerSession.create({
        data: {
          customerId: customer.id,
          tokenHash: hashToken(token),
          expiresAt,
        } as Prisma.CustomerSessionUncheckedCreateInput,
      }),
    ]);
    return { token, expiresAt };
  }

  async logout(sessionId: string): Promise<void> {
    await this.db.client.customerSession.updateMany({
      where: { id: sessionId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  /** Motos do cliente com garantias, revisões e ordens de serviço. */
  async me(customerId: string) {
    const customer = await this.db.client.customer.findUnique({
      where: { id: customerId },
      select: {
        name: true,
        sales: {
          orderBy: { soldAt: 'desc' },
          select: {
            id: true,
            vehicleName: true,
            colorName: true,
            plate: true,
            soldAt: true,
            warranties: {
              orderBy: { startsAt: 'asc' },
              select: {
                kind: true,
                startsAt: true,
                endsAt: true,
                description: true,
              },
            },
            maintenance: {
              orderBy: [{ dueAt: 'asc' }, { createdAt: 'asc' }],
              select: {
                id: true,
                title: true,
                dueAt: true,
                dueKm: true,
                checklist: true,
                status: true,
                scheduledFor: true,
                doneAt: true,
              },
            },
            serviceOrders: {
              orderBy: { openedAt: 'desc' },
              select: {
                number: true,
                type: true,
                status: true,
                openedAt: true,
                deliveredAt: true,
                items: { select: { quantity: true, unitPrice: true } },
              },
            },
          },
        },
      },
    });
    if (!customer) throw new NotFoundException('Cliente não encontrado');
    return {
      name: customer.name,
      sales: customer.sales.map((sale) => ({
        ...sale,
        serviceOrders: sale.serviceOrders.map(({ items, ...order }) => ({
          ...order,
          total: orderTotal(items),
        })),
      })),
    };
  }

  /** O cliente pede para agendar a revisão; a loja confirma a data. */
  async requestMaintenance(customerId: string, scheduleId: string) {
    const schedule = await this.db.client.maintenanceSchedule.findFirst({
      where: { id: scheduleId, sale: { customerId } },
      select: { status: true },
    });
    if (!schedule) throw new NotFoundException('Revisão não encontrada');
    const allowed: MaintenanceStatus[] = [
      MaintenanceStatus.PENDING,
      MaintenanceStatus.MISSED,
    ];
    if (!allowed.includes(schedule.status)) {
      throw new ConflictException('Esta revisão já foi pedida ou agendada');
    }
    await this.db.client.maintenanceSchedule.update({
      where: { id: scheduleId },
      data: { status: MaintenanceStatus.REQUESTED, requestedAt: new Date() },
    });
  }
}

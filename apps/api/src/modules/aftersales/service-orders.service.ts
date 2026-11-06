import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { fromCents, toCents } from '@manager-showcase/shared/contracts';
import { TenantPrismaService } from '../../database/tenant-prisma.service';
import { Prisma } from '../../generated/prisma/client';
import {
  MaintenanceStatus,
  ServiceOrderStatus,
  ServiceOrderType,
} from '../../generated/prisma/enums';
import { pageArgs } from '../admin/dto/pagination.dto';
import { serviceOrderReadyEmail } from '../mail/aftersales-emails';
import { MailService } from '../mail/mail.service';
import {
  CreateServiceOrderDto,
  ServiceOrderItemDto,
  ServiceOrdersQueryDto,
  UpdateServiceOrderDto,
} from './dto/aftersales.dto';

const ORDER_INCLUDE = {
  customer: {
    select: { id: true, name: true, phone: true, email: true, document: true },
  },
  sale: {
    select: {
      id: true,
      vehicleName: true,
      vin: true,
      plate: true,
      colorName: true,
    },
  },
  items: { orderBy: { position: 'asc' } },
  maintenance: { select: { id: true, title: true, status: true } },
  claims: { select: { id: true, description: true, status: true } },
} satisfies Prisma.ServiceOrderInclude;

type OrderRow = Prisma.ServiceOrderGetPayload<{
  include: typeof ORDER_INCLUDE;
}>;

/** Status finais: a OS não muda mais. */
const FINAL: ServiceOrderStatus[] = [
  ServiceOrderStatus.DELIVERED,
  ServiceOrderStatus.CANCELED,
];

const BRL = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
});

/** Soma quantidade × preço em centavos (sem erro de ponto flutuante). */
export function orderTotal(
  items: readonly {
    quantity: { toString(): string };
    unitPrice: { toString(): string };
  }[],
): string {
  const cents = items.reduce(
    (sum, item) =>
      sum +
      Math.round(
        (toCents(item.quantity.toString()) *
          toCents(item.unitPrice.toString())) /
          100,
      ),
    0,
  );
  return fromCents(cents);
}

/** Oficina: ordens de serviço da loja ativa. */
@Injectable()
export class ServiceOrdersService {
  private readonly logger = new Logger(ServiceOrdersService.name);

  constructor(
    private readonly db: TenantPrismaService,
    private readonly mail: MailService,
  ) {}

  async list(query: ServiceOrdersQueryDto) {
    const search = query.search;
    const number = search && /^\d+$/.test(search) ? Number(search) : null;
    const where: Prisma.ServiceOrderWhereInput = {
      ...(query.status ? { status: query.status } : {}),
      ...(query.open ? { status: { notIn: FINAL } } : {}),
      ...(search
        ? {
            OR: [
              ...(number ? [{ number }] : []),
              { customer: { name: { contains: search, mode: 'insensitive' } } },
              {
                sale: {
                  vehicleName: { contains: search, mode: 'insensitive' },
                },
              },
            ],
          }
        : {}),
    };
    const [rows, total] = await Promise.all([
      this.db.client.serviceOrder.findMany({
        where,
        orderBy: { number: 'desc' },
        ...pageArgs(query),
        include: ORDER_INCLUDE,
      }),
      this.db.client.serviceOrder.count({ where }),
    ]);
    return {
      items: rows.map((row) => this.view(row)),
      total,
      page: query.page,
      pageSize: query.pageSize,
    };
  }

  async get(id: string) {
    const row = await this.db.client.serviceOrder.findUnique({
      where: { id },
      include: ORDER_INCLUDE,
    });
    if (!row) throw new NotFoundException('Ordem de serviço não encontrada');
    return this.view(row);
  }

  async create(
    dto: CreateServiceOrderDto,
  ): Promise<ReturnType<ServiceOrdersService['view']>> {
    const customer = await this.db.client.customer.findUnique({
      where: { id: dto.customerId },
      select: { id: true },
    });
    if (!customer) throw new NotFoundException('Cliente não encontrado');
    if (dto.saleId) {
      const sale = await this.db.client.sale.findUnique({
        where: { id: dto.saleId },
        select: { customerId: true },
      });
      if (!sale || sale.customerId !== dto.customerId) {
        throw new BadRequestException('A venda não é deste cliente');
      }
    }
    const id = await this.createWithNumber({
      customerId: dto.customerId,
      saleId: dto.saleId ?? null,
      type: dto.type,
      complaint: dto.complaint,
      odometerKm: dto.odometerKm ?? null,
    });
    return this.get(id);
  }

  /**
   * Cria com o próximo número da loja. Duas OS abertas ao mesmo tempo podem
   * disputar o número: a única (tenantId, number) recusa uma e ela tenta de novo.
   */
  async createWithNumber(data: {
    customerId: string;
    saleId: string | null;
    type: ServiceOrderType;
    complaint: string;
    odometerKm?: number | null;
  }): Promise<string> {
    for (let attempt = 0; ; attempt++) {
      const last = await this.db.client.serviceOrder.findFirst({
        orderBy: { number: 'desc' },
        select: { number: true },
      });
      try {
        const order = await this.db.client.serviceOrder.create({
          data: {
            ...data,
            number: (last?.number ?? 0) + 1,
          } as Prisma.ServiceOrderUncheckedCreateInput,
        });
        return order.id;
      } catch (error) {
        const conflict =
          error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === 'P2002';
        if (!conflict || attempt >= 4) throw error;
      }
    }
  }

  async update(id: string, dto: UpdateServiceOrderDto) {
    await this.assertEditable(id);
    await this.db.client.serviceOrder.update({ where: { id }, data: dto });
    return this.get(id);
  }

  /** Substitui os itens (peças e mão de obra), na ordem enviada. */
  async saveItems(id: string, items: ServiceOrderItemDto[]) {
    await this.assertEditable(id);
    const db = this.db.client;
    await db.$transaction([
      db.serviceOrderItem.deleteMany({ where: { serviceOrderId: id } }),
      db.serviceOrderItem.createMany({
        data: items.map((item, position) => ({
          serviceOrderId: id,
          kind: item.kind,
          description: item.description,
          quantity: new Prisma.Decimal(String(item.quantity)),
          unitPrice: new Prisma.Decimal(String(item.unitPrice)),
          position,
        })) as Prisma.ServiceOrderItemCreateManyInput[],
      }),
    ]);
    return this.get(id);
  }

  /**
   * Muda o status. READY avisa o cliente por e-mail; DELIVERED conclui as
   * revisões ligadas à OS.
   */
  async updateStatus(id: string, status: ServiceOrderStatus) {
    const current = await this.assertEditable(id);
    if (current.status === status) return this.get(id);
    const now = new Date();
    await this.db.client.$transaction(async (tx) => {
      await tx.serviceOrder.update({
        where: { id },
        data: {
          status,
          ...(status === ServiceOrderStatus.READY ? { readyAt: now } : {}),
          ...(status === ServiceOrderStatus.DELIVERED
            ? { deliveredAt: now }
            : {}),
        },
      });
      if (status === ServiceOrderStatus.DELIVERED) {
        await tx.maintenanceSchedule.updateMany({
          where: { serviceOrderId: id },
          data: { status: MaintenanceStatus.DONE, doneAt: now },
        });
      }
      if (status === ServiceOrderStatus.CANCELED) {
        // A revisão volta para a fila; a OS cancelada não a conclui.
        await tx.maintenanceSchedule.updateMany({
          where: {
            serviceOrderId: id,
            status: { not: MaintenanceStatus.DONE },
          },
          data: { serviceOrderId: null, status: MaintenanceStatus.PENDING },
        });
      }
    });
    const order = await this.get(id);
    if (status === ServiceOrderStatus.READY && order.customer.email) {
      try {
        const store = await this.db.client.tenant.findFirstOrThrow({
          select: { name: true, theme: { select: { displayName: true } } },
        });
        const storeName = store.theme?.displayName ?? store.name;
        await this.mail.send(
          serviceOrderReadyEmail({
            to: order.customer.email,
            customerName: order.customer.name,
            storeName,
            number: order.number,
            vehicleName: order.sale?.vehicleName ?? null,
            total: BRL.format(Number(order.total)),
          }),
        );
      } catch (error) {
        // O aviso não pode desfazer a mudança de status.
        this.logger.warn(
          { err: error, orderId: id },
          'Aviso de OS pronta não enviado',
        );
      }
    }
    return order;
  }

  private async assertEditable(id: string) {
    const order = await this.db.client.serviceOrder.findUnique({
      where: { id },
      select: { status: true },
    });
    if (!order) throw new NotFoundException('Ordem de serviço não encontrada');
    if (FINAL.includes(order.status)) {
      throw new ConflictException(
        'OS entregue ou cancelada não pode mais ser alterada',
      );
    }
    return order;
  }

  private view(row: OrderRow) {
    return { ...row, total: orderTotal(row.items) };
  }
}

import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { ConfigurationSnapshot } from '@manager-showcase/shared/contracts';
import { TenantPrismaService } from '../../database/tenant-prisma.service';
import { Prisma } from '../../generated/prisma/client';
import { LeadStatus } from '../../generated/prisma/enums';
import { pageArgs } from '../admin/dto/pagination.dto';
import { CustomersService } from './customers.service';
import {
  CreateSaleDto,
  SearchQueryDto,
  UpdateSaleDto,
} from './dto/aftersales.dto';
import { planMaintenance, planWarranties } from './sale-plan';

const SALE_INCLUDE = {
  customer: {
    select: { id: true, name: true, document: true, phone: true, email: true },
  },
  warranties: {
    orderBy: { startsAt: 'asc' },
    include: { claims: { orderBy: { openedAt: 'desc' } } },
  },
  maintenance: { orderBy: [{ dueAt: 'asc' }, { createdAt: 'asc' }] },
  serviceOrders: {
    orderBy: { openedAt: 'desc' },
    select: {
      id: true,
      number: true,
      type: true,
      status: true,
      openedAt: true,
    },
  },
} satisfies Prisma.SaleInclude;

const asNumber = (value: unknown) =>
  typeof value === 'number' && value > 0 ? value : null;

function isSnapshot(value: unknown): value is ConfigurationSnapshot {
  return (
    !!value &&
    typeof value === 'object' &&
    Array.isArray((value as ConfigurationSnapshot).items)
  );
}

/**
 * Vendas da loja ativa. Registrar a venda cria, numa transação, as garantias
 * (prazos da ficha técnica + garantia estendida comprada) e a agenda de
 * revisões (plano de manutenção do modelo).
 */
@Injectable()
export class SalesService {
  constructor(
    private readonly db: TenantPrismaService,
    private readonly customers: CustomersService,
  ) {}

  async list(query: SearchQueryDto) {
    const search = query.search;
    const where: Prisma.SaleWhereInput = search
      ? {
          OR: [
            { vehicleName: { contains: search, mode: 'insensitive' } },
            { vin: { contains: search.toUpperCase() } },
            { plate: { contains: search.toUpperCase().replace(/[\s-]/g, '') } },
            { customer: { name: { contains: search, mode: 'insensitive' } } },
          ],
        }
      : {};
    const [items, total] = await Promise.all([
      this.db.client.sale.findMany({
        where,
        orderBy: { soldAt: 'desc' },
        ...pageArgs(query),
        include: { customer: { select: { id: true, name: true } } },
      }),
      this.db.client.sale.count({ where }),
    ]);
    return { items, total, page: query.page, pageSize: query.pageSize };
  }

  async get(id: string) {
    const sale = await this.db.client.sale.findUnique({
      where: { id },
      include: SALE_INCLUDE,
    });
    if (!sale) throw new NotFoundException('Venda não encontrada');
    return sale;
  }

  async create(dto: CreateSaleDto) {
    const customerId = await this.resolveCustomer(dto);
    const lead = dto.leadId
      ? await this.db.client.lead.findUnique({ where: { id: dto.leadId } })
      : null;
    if (dto.leadId && !lead) throw new NotFoundException('Lead não encontrado');

    const productId = dto.productId ?? lead?.productId ?? null;
    const product = productId
      ? await this.db.client.product.findUnique({
          where: { id: productId },
          include: {
            specification: { select: { details: true } },
            maintenance: { orderBy: { position: 'asc' } },
          },
        })
      : null;
    if (productId && !product)
      throw new NotFoundException('Veículo não encontrado');

    const vehicleName = dto.vehicleName ?? product?.name;
    if (!vehicleName) {
      throw new BadRequestException('Informe o veículo vendido');
    }
    const configuration = isSnapshot(lead?.configuration)
      ? lead.configuration
      : null;
    const details = (product?.specification?.details ?? {}) as Record<
      string,
      unknown
    >;
    const soldAt = new Date(dto.soldAt);
    const warranties = planWarranties({
      soldAt,
      vehicleMonths: asNumber(details['warrantyMonths']),
      batteryMonths: asNumber(details['batteryWarrantyMonths']),
      configuration,
    });
    const maintenance = planMaintenance(soldAt, product?.maintenance ?? []);

    try {
      const saleId = await this.db.client.$transaction(async (tx) => {
        const sale = await tx.sale.create({
          data: {
            customerId,
            productId,
            leadId: lead?.id ?? null,
            vehicleName,
            colorName: dto.colorName ?? configuration?.color?.name ?? null,
            configuration: configuration ?? undefined,
            vin: dto.vin ?? null,
            plate: dto.plate ?? null,
            batterySerial: dto.batterySerial ?? null,
            soldAt,
            invoiceNumber: dto.invoiceNumber ?? null,
            total: new Prisma.Decimal(String(dto.total)),
            notes: dto.notes ?? null,
          } as Prisma.SaleUncheckedCreateInput,
        });
        if (warranties.length) {
          await tx.warranty.createMany({
            data: warranties.map((w) => ({
              ...w,
              saleId: sale.id,
            })) as Prisma.WarrantyCreateManyInput[],
          });
        }
        if (maintenance.length) {
          await tx.maintenanceSchedule.createMany({
            data: maintenance.map((m) => ({
              ...m,
              estimatedPrice: m.estimatedPrice
                ? new Prisma.Decimal(m.estimatedPrice)
                : null,
              saleId: sale.id,
            })) as unknown as Prisma.MaintenanceScheduleCreateManyInput[],
          });
        }
        if (lead) {
          await tx.lead.update({
            where: { id: lead.id },
            data: { status: LeadStatus.CONVERTED },
          });
        }
        return sale.id;
      });
      return this.get(saleId);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('Já existe uma venda com este chassi');
      }
      throw error;
    }
  }

  async update(id: string, dto: UpdateSaleDto) {
    try {
      await this.db.client.sale.update({ where: { id }, data: dto });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('Já existe uma venda com este chassi');
      }
      throw error;
    }
    return this.get(id);
  }

  /** Apaga a venda e o que nasceu dela; recusado se já houver OS. */
  async remove(id: string): Promise<void> {
    const orders = await this.db.client.serviceOrder.count({
      where: { saleId: id },
    });
    if (orders) {
      throw new ConflictException(
        'A venda tem ordens de serviço; cancele-as em vez de apagar a venda',
      );
    }
    await this.db.client.sale.delete({ where: { id } });
  }

  /** Cliente informado, ou cadastrado na hora (reaproveita o mesmo CPF). */
  private async resolveCustomer(dto: CreateSaleDto): Promise<string> {
    if (dto.customerId) {
      const found = await this.db.client.customer.findUnique({
        where: { id: dto.customerId },
        select: { id: true },
      });
      if (!found) throw new NotFoundException('Cliente não encontrado');
      return found.id;
    }
    if (!dto.customer) {
      throw new BadRequestException('Informe o cliente da venda');
    }
    const existing = await this.db.client.customer.findFirst({
      where: { document: dto.customer.document },
      select: { id: true },
    });
    if (existing) return existing.id;
    return (await this.customers.create(dto.customer)).id;
  }
}

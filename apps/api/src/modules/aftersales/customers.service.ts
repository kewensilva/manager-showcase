import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { TenantPrismaService } from '../../database/tenant-prisma.service';
import { Prisma } from '../../generated/prisma/client';
import { pageArgs } from '../admin/dto/pagination.dto';
import {
  CustomerDto,
  SearchQueryDto,
  UpdateCustomerDto,
} from './dto/aftersales.dto';

const dateOrNull = (value: string | null | undefined) =>
  value === undefined ? undefined : value === null ? null : new Date(value);

/** Clientes da loja ativa e a ficha com todo o histórico. */
@Injectable()
export class CustomersService {
  constructor(private readonly db: TenantPrismaService) {}

  async list(query: SearchQueryDto) {
    const search = query.search;
    const digits = search?.replace(/\D/g, '');
    const where: Prisma.CustomerWhereInput = search
      ? {
          OR: [
            { name: { contains: search, mode: 'insensitive' } },
            { email: { contains: search.toLowerCase() } },
            ...(digits
              ? [
                  { document: { contains: digits } },
                  { phone: { contains: digits } },
                ]
              : []),
          ],
        }
      : {};
    const [items, total] = await Promise.all([
      this.db.client.customer.findMany({
        where,
        orderBy: { name: 'asc' },
        ...pageArgs(query),
        include: {
          _count: { select: { sales: true, serviceOrders: true } },
          sales: {
            orderBy: { soldAt: 'desc' },
            take: 1,
            select: { vehicleName: true, soldAt: true },
          },
        },
      }),
      this.db.client.customer.count({ where }),
    ]);
    return { items, total, page: query.page, pageSize: query.pageSize };
  }

  /** Ficha completa: compras com garantias e revisões, e as OS. */
  async get(id: string) {
    const customer = await this.db.client.customer.findUnique({
      where: { id },
      include: {
        sales: {
          orderBy: { soldAt: 'desc' },
          include: {
            warranties: {
              orderBy: { startsAt: 'asc' },
              include: { claims: { orderBy: { openedAt: 'desc' } } },
            },
            maintenance: { orderBy: [{ dueAt: 'asc' }, { createdAt: 'asc' }] },
          },
        },
        serviceOrders: {
          orderBy: { openedAt: 'desc' },
          include: { items: true, sale: { select: { vehicleName: true } } },
        },
      },
    });
    if (!customer) throw new NotFoundException('Cliente não encontrado');
    return customer;
  }

  async create(dto: CustomerDto) {
    await this.assertDocumentFree(dto.document);
    // `consent` é só a confirmação do aceite; o banco guarda a data.
    const { birthDate, ...rest } = dto;
    const data: Omit<typeof rest, 'consent'> & { consent?: true } = rest;
    delete data.consent;
    return this.db.client.customer.create({
      data: {
        ...data,
        email: data.email?.toLowerCase() ?? null,
        birthDate: dateOrNull(birthDate),
        consentAt: new Date(),
      } as Prisma.CustomerUncheckedCreateInput,
    });
  }

  async update(id: string, dto: UpdateCustomerDto) {
    const { birthDate, ...data } = dto;
    await this.db.client.customer.update({
      where: { id },
      data: {
        ...data,
        ...(data.email !== undefined
          ? { email: data.email?.toLowerCase() ?? null }
          : {}),
        birthDate: dateOrNull(birthDate),
      },
    });
    return this.get(id);
  }

  async assertDocumentFree(document: string): Promise<void> {
    const taken = await this.db.client.customer.findFirst({
      where: { document },
      select: { id: true },
    });
    if (taken) {
      throw new ConflictException('Já existe um cliente com este CPF na loja');
    }
  }
}

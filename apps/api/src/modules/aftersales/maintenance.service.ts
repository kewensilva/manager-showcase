import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { TenantPrismaService } from '../../database/tenant-prisma.service';
import { Prisma } from '../../generated/prisma/client';
import {
  MaintenanceStatus,
  ReminderChannel,
  ServiceOrderStatus,
  ServiceOrderType,
  WarrantyClaimStatus,
} from '../../generated/prisma/enums';
import { pageArgs } from '../admin/dto/pagination.dto';
import {
  CreateClaimDto,
  MaintenanceQueryDto,
  SaveMaintenancePlanDto,
  UpdateClaimDto,
  UpdateMaintenanceDto,
  WarrantiesQueryDto,
} from './dto/aftersales.dto';
import { addMonths, dayOf } from './sale-plan';
import { ServiceOrdersService } from './service-orders.service';

const DAY = 24 * 60 * 60 * 1000;
const addDays = (date: Date, days: number) =>
  new Date(date.getTime() + days * DAY);

/** Lembrete da revisão: 15 dias antes ("due_soon") ou no dia/atrasada. */
export const REMINDER_WINDOW_DAYS = 15;
export function reminderStage(
  dueAt: Date,
  today: Date,
): 'due_soon' | 'due_today' {
  return dueAt.getTime() > today.getTime() ? 'due_soon' : 'due_today';
}

const SCHEDULE_INCLUDE = {
  sale: {
    select: {
      id: true,
      vehicleName: true,
      plate: true,
      customer: { select: { id: true, name: true, phone: true, email: true } },
    },
  },
  serviceOrder: { select: { id: true, number: true, status: true } },
  reminders: { select: { channel: true, stage: true, sentAt: true } },
} satisfies Prisma.MaintenanceScheduleInclude;

/**
 * Revisões, garantias e o plano de manutenção dos modelos (loja ativa).
 */
@Injectable()
export class MaintenanceService {
  constructor(
    private readonly db: TenantPrismaService,
    private readonly orders: ServiceOrdersService,
  ) {}

  // ─── Revisões ───────────────────────────────────────────────────────────

  async list(query: MaintenanceQueryDto) {
    const today = dayOf(new Date());
    const filters: Record<string, Prisma.MaintenanceScheduleWhereInput> = {
      upcoming: {
        status: {
          in: [MaintenanceStatus.PENDING, MaintenanceStatus.SCHEDULED],
        },
        dueAt: { gte: today, lte: addDays(today, 30) },
      },
      overdue: { status: MaintenanceStatus.PENDING, dueAt: { lt: today } },
      requested: { status: MaintenanceStatus.REQUESTED },
      scheduled: { status: MaintenanceStatus.SCHEDULED },
      done: { status: MaintenanceStatus.DONE },
    };
    const where = filters[query.filter ?? 'upcoming'];
    const [items, total] = await Promise.all([
      this.db.client.maintenanceSchedule.findMany({
        where,
        orderBy:
          query.filter === 'done'
            ? { doneAt: 'desc' }
            : query.filter === 'scheduled'
              ? { scheduledFor: 'asc' }
              : { dueAt: 'asc' },
        ...pageArgs(query),
        include: SCHEDULE_INCLUDE,
      }),
      this.db.client.maintenanceSchedule.count({ where }),
    ]);
    return { items, total, page: query.page, pageSize: query.pageSize };
  }

  async update(id: string, dto: UpdateMaintenanceDto) {
    const schedule = await this.get(id);
    if (schedule.status === MaintenanceStatus.DONE && dto.status !== 'DONE') {
      throw new ConflictException('Revisão já concluída');
    }
    await this.db.client.maintenanceSchedule.update({
      where: { id },
      data: {
        status: dto.status,
        scheduledFor:
          dto.status === MaintenanceStatus.SCHEDULED
            ? new Date(dto.scheduledFor as string)
            : dto.status === MaintenanceStatus.PENDING
              ? null
              : undefined,
        doneAt: dto.status === MaintenanceStatus.DONE ? new Date() : null,
      },
    });
    return this.get(id);
  }

  /** Abre a OS da revisão (tipo MAINTENANCE) e liga as duas. */
  async openServiceOrder(id: string) {
    const schedule = await this.get(id);
    if (schedule.serviceOrderId) {
      throw new ConflictException('Esta revisão já tem uma ordem de serviço');
    }
    if (schedule.status === MaintenanceStatus.DONE) {
      throw new ConflictException('Revisão já concluída');
    }
    const checklist = Array.isArray(schedule.checklist)
      ? (schedule.checklist as unknown[]).filter((c) => typeof c === 'string')
      : [];
    const orderId = await this.orders.createWithNumber({
      customerId: schedule.sale.customer.id,
      saleId: schedule.sale.id,
      type: ServiceOrderType.MAINTENANCE,
      complaint: [schedule.title, ...checklist.map((c) => `• ${c}`)].join('\n'),
    });
    await this.db.client.maintenanceSchedule.update({
      where: { id },
      data: {
        serviceOrderId: orderId,
        status: MaintenanceStatus.SCHEDULED,
        scheduledFor: schedule.scheduledFor ?? new Date(),
      },
    });
    return this.orders.get(orderId);
  }

  /**
   * Fila de lembretes por WhatsApp: revisões pendentes que vencem em até 15
   * dias (ou venceram há até 30) e ainda não receberam o aviso desta etapa.
   */
  async reminderQueue() {
    const today = dayOf(new Date());
    const rows = await this.db.client.maintenanceSchedule.findMany({
      where: {
        status: MaintenanceStatus.PENDING,
        dueAt: {
          gte: addDays(today, -30),
          lte: addDays(today, REMINDER_WINDOW_DAYS),
        },
      },
      orderBy: { dueAt: 'asc' },
      take: 200,
      include: SCHEDULE_INCLUDE,
    });
    return rows.filter((row) => {
      const stage = reminderStage(row.dueAt as Date, today);
      return !row.reminders.some(
        (r) => r.channel === ReminderChannel.WHATSAPP && r.stage === stage,
      );
    });
  }

  /** Registra que o lembrete foi enviado pelo WhatsApp (um por etapa). */
  async markReminded(id: string, userId: string) {
    const schedule = await this.get(id);
    if (!schedule.dueAt) {
      throw new BadRequestException('Revisão sem data não entra na fila');
    }
    const stage = reminderStage(schedule.dueAt, dayOf(new Date()));
    await this.db.client.reminderLog.upsert({
      where: {
        scheduleId_channel_stage: {
          scheduleId: id,
          channel: ReminderChannel.WHATSAPP,
          stage,
        },
      },
      update: {},
      create: {
        scheduleId: id,
        channel: ReminderChannel.WHATSAPP,
        stage,
        sentById: userId,
      } as Prisma.ReminderLogUncheckedCreateInput,
    });
    return this.get(id);
  }

  async get(id: string) {
    const row = await this.db.client.maintenanceSchedule.findUnique({
      where: { id },
      include: SCHEDULE_INCLUDE,
    });
    if (!row) throw new NotFoundException('Revisão não encontrada');
    return row;
  }

  // ─── Garantias ──────────────────────────────────────────────────────────

  async warranties(query: WarrantiesQueryDto) {
    const today = dayOf(new Date());
    const filters: Record<string, Prisma.WarrantyWhereInput> = {
      active: { endsAt: { gte: today } },
      expiring: { endsAt: { gte: today, lte: addDays(today, 30) } },
      expired: { endsAt: { lt: today } },
    };
    const search = query.search;
    const where: Prisma.WarrantyWhereInput = {
      ...filters[query.filter ?? 'active'],
      ...(search
        ? {
            sale: {
              OR: [
                { vehicleName: { contains: search, mode: 'insensitive' } },
                { vin: { contains: search.toUpperCase() } },
                {
                  customer: { name: { contains: search, mode: 'insensitive' } },
                },
              ],
            },
          }
        : {}),
    };
    const [items, total] = await Promise.all([
      this.db.client.warranty.findMany({
        where,
        orderBy: { endsAt: query.filter === 'expired' ? 'desc' : 'asc' },
        ...pageArgs(query),
        include: {
          sale: {
            select: {
              id: true,
              vehicleName: true,
              vin: true,
              customer: { select: { id: true, name: true, phone: true } },
            },
          },
          claims: { orderBy: { openedAt: 'desc' } },
        },
      }),
      this.db.client.warranty.count({ where }),
    ]);
    return { items, total, page: query.page, pageSize: query.pageSize };
  }

  /** Aciona a garantia; opcionalmente já abre a OS de garantia. */
  async createClaim(warrantyId: string, dto: CreateClaimDto) {
    const warranty = await this.db.client.warranty.findUnique({
      where: { id: warrantyId },
      include: { sale: { select: { id: true, customerId: true } } },
    });
    if (!warranty) throw new NotFoundException('Garantia não encontrada');
    if (warranty.endsAt < dayOf(new Date())) {
      throw new ConflictException('Garantia vencida');
    }
    const serviceOrderId = dto.openServiceOrder
      ? await this.orders.createWithNumber({
          customerId: warranty.sale.customerId,
          saleId: warranty.sale.id,
          type: ServiceOrderType.WARRANTY,
          complaint: dto.description,
        })
      : null;
    return this.db.client.warrantyClaim.create({
      data: {
        warrantyId,
        description: dto.description,
        serviceOrderId,
      } as Prisma.WarrantyClaimUncheckedCreateInput,
    });
  }

  async updateClaim(id: string, dto: UpdateClaimDto) {
    const closed: WarrantyClaimStatus[] = [
      WarrantyClaimStatus.DONE,
      WarrantyClaimStatus.DENIED,
    ];
    return this.db.client.warrantyClaim.update({
      where: { id },
      data: {
        status: dto.status,
        resolution: dto.resolution,
        closedAt: closed.includes(dto.status) ? new Date() : null,
      },
    });
  }

  // ─── Plano de manutenção do modelo ──────────────────────────────────────

  async plan(productId: string) {
    await this.ensureProduct(productId);
    return this.db.client.maintenancePlanItem.findMany({
      where: { productId },
      orderBy: { position: 'asc' },
    });
  }

  /**
   * Substitui o plano do modelo. Vale para vendas futuras: as revisões já
   * agendadas não mudam.
   */
  async savePlan(productId: string, dto: SaveMaintenancePlanDto) {
    await this.ensureProduct(productId);
    if (dto.items.some((item) => !item.km && !item.months)) {
      throw new BadRequestException(
        'Cada revisão precisa de quilometragem ou de meses',
      );
    }
    const db = this.db.client;
    await db.$transaction([
      db.maintenancePlanItem.deleteMany({ where: { productId } }),
      db.maintenancePlanItem.createMany({
        data: dto.items.map((item, position) => ({
          productId,
          title: item.title,
          km: item.km ?? null,
          months: item.months ?? null,
          checklist: item.checklist,
          estimatedPrice:
            item.estimatedPrice === null || item.estimatedPrice === undefined
              ? null
              : new Prisma.Decimal(String(item.estimatedPrice)),
          position,
        })) as unknown as Prisma.MaintenancePlanItemCreateManyInput[],
      }),
    ]);
    return this.plan(productId);
  }

  // ─── Indicadores ────────────────────────────────────────────────────────

  async overview() {
    const today = dayOf(new Date());
    const c = this.db.client;
    const [
      upcomingWeek,
      overdue,
      requested,
      openOrders,
      readyOrders,
      expiringWarranties,
      openClaims,
      customers,
      salesLast30Days,
      reminderQueue,
    ] = await Promise.all([
      c.maintenanceSchedule.count({
        where: {
          status: {
            in: [MaintenanceStatus.PENDING, MaintenanceStatus.SCHEDULED],
          },
          dueAt: { gte: today, lte: addDays(today, 7) },
        },
      }),
      c.maintenanceSchedule.count({
        where: { status: MaintenanceStatus.PENDING, dueAt: { lt: today } },
      }),
      c.maintenanceSchedule.count({
        where: { status: MaintenanceStatus.REQUESTED },
      }),
      c.serviceOrder.count({
        where: {
          status: {
            in: [
              ServiceOrderStatus.OPEN,
              ServiceOrderStatus.IN_PROGRESS,
              ServiceOrderStatus.WAITING_PARTS,
            ],
          },
        },
      }),
      c.serviceOrder.count({ where: { status: ServiceOrderStatus.READY } }),
      c.warranty.count({
        where: { endsAt: { gte: today, lte: addDays(today, 30) } },
      }),
      c.warrantyClaim.count({
        where: {
          status: {
            in: [WarrantyClaimStatus.OPEN, WarrantyClaimStatus.APPROVED],
          },
        },
      }),
      c.customer.count(),
      c.sale.count({ where: { soldAt: { gte: addMonths(today, -1) } } }),
      this.reminderQueue().then((queue) => queue.length),
    ]);
    return {
      maintenance: { upcomingWeek, overdue, requested },
      serviceOrders: { open: openOrders, ready: readyOrders },
      warranties: { expiring: expiringWarranties, openClaims },
      customers,
      salesLast30Days,
      reminderQueue,
    };
  }

  private async ensureProduct(productId: string) {
    const product = await this.db.client.product.findUnique({
      where: { id: productId },
      select: { id: true },
    });
    if (!product) throw new NotFoundException('Veículo não encontrado');
  }
}

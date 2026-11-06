import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import type { AuthUser } from '../../common/auth/auth-user';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { StoreAccess } from '../../common/decorators/store-access.decorator';
import { MembershipRole } from '../../generated/prisma/enums';
import { Audited } from '../audit/audited.decorator';
import { CustomersService } from './customers.service';
import {
  CreateClaimDto,
  CreateSaleDto,
  CreateServiceOrderDto,
  CustomerDto,
  MaintenanceQueryDto,
  ReminderDto,
  SaveMaintenancePlanDto,
  SaveServiceOrderItemsDto,
  SearchQueryDto,
  ServiceOrdersQueryDto,
  UpdateClaimDto,
  UpdateCustomerDto,
  UpdateMaintenanceDto,
  UpdateSaleDto,
  UpdateServiceOrderDto,
  UpdateServiceOrderStatusDto,
  WarrantiesQueryDto,
} from './dto/aftersales.dto';
import { MaintenanceService } from './maintenance.service';
import { SalesService } from './sales.service';
import { ServiceOrdersService } from './service-orders.service';

const id = () => new ParseUUIDPipe();

/** Pós-venda da loja ativa: clientes e vendas. */
@StoreAccess()
@Controller('store/aftersales')
export class AftersalesController {
  constructor(
    private readonly customers: CustomersService,
    private readonly sales: SalesService,
    private readonly maintenance: MaintenanceService,
  ) {}

  @Get('overview')
  overview() {
    return this.maintenance.overview();
  }

  // ─── Clientes ───────────────────────────────────────────────────────────

  @Get('customers')
  listCustomers(@Query() query: SearchQueryDto) {
    return this.customers.list(query);
  }

  @Post('customers')
  @Audited({
    action: 'customer.create',
    entityType: 'Customer',
    entityIdFromResult: true,
  })
  createCustomer(@Body() dto: CustomerDto) {
    return this.customers.create(dto);
  }

  @Get('customers/:id')
  getCustomer(@Param('id', id()) customerId: string) {
    return this.customers.get(customerId);
  }

  @Patch('customers/:id')
  @Audited({ action: 'customer.update', entityType: 'Customer' })
  updateCustomer(
    @Param('id', id()) customerId: string,
    @Body() dto: UpdateCustomerDto,
  ) {
    return this.customers.update(customerId, dto);
  }

  // ─── Vendas ─────────────────────────────────────────────────────────────

  @Get('sales')
  listSales(@Query() query: SearchQueryDto) {
    return this.sales.list(query);
  }

  @Post('sales')
  @Audited({
    action: 'sale.create',
    entityType: 'Sale',
    entityIdFromResult: true,
  })
  createSale(@Body() dto: CreateSaleDto) {
    return this.sales.create(dto);
  }

  @Get('sales/:id')
  getSale(@Param('id', id()) saleId: string) {
    return this.sales.get(saleId);
  }

  @Patch('sales/:id')
  @Audited({ action: 'sale.update', entityType: 'Sale' })
  updateSale(@Param('id', id()) saleId: string, @Body() dto: UpdateSaleDto) {
    return this.sales.update(saleId, dto);
  }

  @Delete('sales/:id')
  @StoreAccess(MembershipRole.STORE_ADMIN)
  @HttpCode(HttpStatus.NO_CONTENT)
  @Audited({ action: 'sale.delete', entityType: 'Sale' })
  removeSale(@Param('id', id()) saleId: string) {
    return this.sales.remove(saleId);
  }
}

/** Garantias, revisões, lembretes e plano de manutenção. */
@StoreAccess()
@Controller('store/aftersales')
export class MaintenanceController {
  constructor(private readonly maintenance: MaintenanceService) {}

  @Get('warranties')
  warranties(@Query() query: WarrantiesQueryDto) {
    return this.maintenance.warranties(query);
  }

  @Post('warranties/:id/claims')
  @Audited({
    action: 'warranty.claim.create',
    entityType: 'Warranty',
    includeBody: true,
  })
  createClaim(
    @Param('id', id()) warrantyId: string,
    @Body() dto: CreateClaimDto,
  ) {
    return this.maintenance.createClaim(warrantyId, dto);
  }

  @Patch('claims/:id')
  @Audited({
    action: 'warranty.claim.update',
    entityType: 'WarrantyClaim',
    includeBody: true,
  })
  updateClaim(@Param('id', id()) claimId: string, @Body() dto: UpdateClaimDto) {
    return this.maintenance.updateClaim(claimId, dto);
  }

  @Get('maintenance')
  list(@Query() query: MaintenanceQueryDto) {
    return this.maintenance.list(query);
  }

  @Get('reminders')
  reminders() {
    return this.maintenance.reminderQueue();
  }

  @Patch('maintenance/:id')
  @Audited({
    action: 'maintenance.update',
    entityType: 'MaintenanceSchedule',
    includeBody: true,
  })
  update(
    @Param('id', id()) scheduleId: string,
    @Body() dto: UpdateMaintenanceDto,
  ) {
    return this.maintenance.update(scheduleId, dto);
  }

  @Post('maintenance/:id/service-order')
  @Audited({
    action: 'maintenance.service_order.create',
    entityType: 'MaintenanceSchedule',
  })
  openServiceOrder(@Param('id', id()) scheduleId: string) {
    return this.maintenance.openServiceOrder(scheduleId);
  }

  @Post('maintenance/:id/reminders')
  markReminded(
    @Param('id', id()) scheduleId: string,
    @Body() _dto: ReminderDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.maintenance.markReminded(scheduleId, user.userId);
  }

  @Get('products/:id/maintenance-plan')
  plan(@Param('id', id()) productId: string) {
    return this.maintenance.plan(productId);
  }

  @Put('products/:id/maintenance-plan')
  @Audited({ action: 'product.maintenance_plan.update', entityType: 'Product' })
  savePlan(
    @Param('id', id()) productId: string,
    @Body() dto: SaveMaintenancePlanDto,
  ) {
    return this.maintenance.savePlan(productId, dto);
  }
}

/** Oficina: ordens de serviço. */
@StoreAccess()
@Controller('store/aftersales/service-orders')
export class ServiceOrdersController {
  constructor(private readonly orders: ServiceOrdersService) {}

  @Get()
  list(@Query() query: ServiceOrdersQueryDto) {
    return this.orders.list(query);
  }

  @Post()
  @Audited({
    action: 'service_order.create',
    entityType: 'ServiceOrder',
    entityIdFromResult: true,
  })
  create(@Body() dto: CreateServiceOrderDto) {
    return this.orders.create(dto);
  }

  @Get(':id')
  get(@Param('id', id()) orderId: string) {
    return this.orders.get(orderId);
  }

  @Patch(':id')
  @Audited({ action: 'service_order.update', entityType: 'ServiceOrder' })
  update(
    @Param('id', id()) orderId: string,
    @Body() dto: UpdateServiceOrderDto,
  ) {
    return this.orders.update(orderId, dto);
  }

  @Put(':id/items')
  @Audited({ action: 'service_order.items.update', entityType: 'ServiceOrder' })
  saveItems(
    @Param('id', id()) orderId: string,
    @Body() dto: SaveServiceOrderItemsDto,
  ) {
    return this.orders.saveItems(orderId, dto.items);
  }

  @Patch(':id/status')
  @Audited({
    action: 'service_order.status.update',
    entityType: 'ServiceOrder',
    includeBody: true,
  })
  updateStatus(
    @Param('id', id()) orderId: string,
    @Body() dto: UpdateServiceOrderStatusDto,
  ) {
    return this.orders.updateStatus(orderId, dto.status);
  }
}

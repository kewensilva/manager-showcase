import { Module } from '@nestjs/common';
import {
  AftersalesController,
  MaintenanceController,
  ServiceOrdersController,
} from './aftersales.controllers';
import { CustomersService } from './customers.service';
import { MaintenanceService } from './maintenance.service';
import { ReminderJobs } from './reminder-jobs';
import { SalesService } from './sales.service';
import { ServiceOrdersService } from './service-orders.service';

/**
 * Pós-venda (rotas /store/aftersales): clientes, vendas, garantias,
 * revisões com lembretes e ordens de serviço.
 */
@Module({
  controllers: [
    AftersalesController,
    MaintenanceController,
    ServiceOrdersController,
  ],
  providers: [
    CustomersService,
    SalesService,
    ServiceOrdersService,
    MaintenanceService,
    ReminderJobs,
  ],
  exports: [ReminderJobs],
})
export class AftersalesModule {}

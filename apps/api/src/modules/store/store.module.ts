import { Module } from '@nestjs/common';
import { InvitesModule } from '../invites/invites.module';
import { PlanLimitsService } from './plan-limits.service';
import { StoreAccountService } from './store-account.service';
import { StoreLeadsService } from './store-leads.service';
import { StoreProductsController } from './store-products.controller';
import { StoreProductsService } from './store-products.service';
import {
  StoreLeadsController,
  StoreOverviewController,
  StoreSettingsController,
  StoreTeamController,
} from './store.controllers';

/** Rotas /store do painel do lojista (loja ativa da sessão). */
@Module({
  imports: [InvitesModule],
  controllers: [
    StoreOverviewController,
    StoreProductsController,
    StoreLeadsController,
    StoreSettingsController,
    StoreTeamController,
  ],
  providers: [
    StoreProductsService,
    StoreLeadsService,
    StoreAccountService,
    PlanLimitsService,
  ],
})
export class StoreModule {}

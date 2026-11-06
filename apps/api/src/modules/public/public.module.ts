import { Module } from '@nestjs/common';
import { CustomerPortalController } from './customer-portal.controller';
import { CustomerPortalService } from './customer-portal.service';
import { CustomerSessionGuard } from './customer-session.guard';
import { PublicController } from './public.controller';
import { PublicStorefrontGuard } from './public-storefront.guard';
import { PublicService } from './public.service';

/** API pública das vitrines (/api/public) e o portal do cliente. */
@Module({
  controllers: [PublicController, CustomerPortalController],
  providers: [
    PublicService,
    PublicStorefrontGuard,
    CustomerPortalService,
    CustomerSessionGuard,
  ],
})
export class PublicModule {}

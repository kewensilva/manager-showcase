import { Module } from '@nestjs/common';
import { PublicController } from './public.controller';
import { PublicStorefrontGuard } from './public-storefront.guard';
import { PublicService } from './public.service';

/** API pública das vitrines (/api/public). */
@Module({
  controllers: [PublicController],
  providers: [PublicService, PublicStorefrontGuard],
})
export class PublicModule {}

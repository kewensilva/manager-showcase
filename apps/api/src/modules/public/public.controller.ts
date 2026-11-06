import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Public } from '../../common/decorators/public.decorator';
import {
  CompareQueryDto,
  CreatePublicLeadDto,
  PublicProductsQueryDto,
  WhatsappClickDto,
} from './dto/public.dto';
import { PublicStorefrontGuard } from './public-storefront.guard';
import { PublicService } from './public.service';

/** Cache curto em CDN/navegador; varia por loja (hostname). */
const CACHE = 'public, max-age=60, stale-while-revalidate=300';

/**
 * API pública da vitrine. Sem autenticação: a loja vem do hostname,
 * resolvido pelo PublicStorefrontGuard.
 */
@Public()
@UseGuards(PublicStorefrontGuard)
@Controller('public')
export class PublicController {
  constructor(private readonly service: PublicService) {}

  @Get('storefront')
  @Header('Cache-Control', CACHE)
  @Header('Vary', 'X-Storefront-Host, Host')
  storefront() {
    return this.service.storefront();
  }

  @Get('products')
  @Header('Cache-Control', CACHE)
  @Header('Vary', 'X-Storefront-Host, Host')
  products(@Query() query: PublicProductsQueryDto) {
    return this.service.products(query);
  }

  @Get('compare')
  @Header('Cache-Control', CACHE)
  @Header('Vary', 'X-Storefront-Host, Host')
  compare(@Query() query: CompareQueryDto) {
    return this.service.compare(query);
  }

  @Get('products/:slug')
  @Header('Cache-Control', CACHE)
  @Header('Vary', 'X-Storefront-Host, Host')
  product(@Param('slug') slug: string) {
    return this.service.product(slug);
  }

  @Get('sitemap')
  @Header('Cache-Control', CACHE)
  @Header('Vary', 'X-Storefront-Host, Host')
  sitemap() {
    return this.service.sitemap();
  }

  @Post('leads')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @HttpCode(HttpStatus.ACCEPTED)
  async createLead(@Body() dto: CreatePublicLeadDto) {
    const configuration = await this.service.createLead(dto);
    return { ok: true, configuration };
  }

  @Post('events/whatsapp-click')
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @HttpCode(HttpStatus.NO_CONTENT)
  whatsappClick(@Body() dto: WhatsappClickDto) {
    return this.service.whatsappClick(dto.productSlug);
  }
}

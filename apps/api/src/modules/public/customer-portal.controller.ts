import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Res,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Transform } from 'class-transformer';
import { Matches } from 'class-validator';
import type { Response } from 'express';
import { Public } from '../../common/decorators/public.decorator';
import { CustomerPortalService } from './customer-portal.service';
import {
  CurrentCustomer,
  CustomerSessionGuard,
  clearCustomerCookie,
  setCustomerCookie,
} from './customer-session.guard';
import { PublicStorefrontGuard } from './public-storefront.guard';

const digits = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.replace(/\D/g, '') : value;

export class CustomerLoginDto {
  @Transform(digits)
  @Matches(/^\d{11}$/, { message: 'CPF com 11 dígitos' })
  document!: string;
}

export class CustomerVerifyDto extends CustomerLoginDto {
  @Transform(digits)
  @Matches(/^\d{6}$/, { message: 'código com 6 dígitos' })
  code!: string;
}

/**
 * Portal do cliente na vitrine (/api/public/customer). A loja vem do hostname;
 * a sessão, do cookie httpOnly emitido na verificação do código.
 */
@Public()
@UseGuards(PublicStorefrontGuard)
@Controller('public/customer')
export class CustomerPortalController {
  constructor(private readonly portal: CustomerPortalService) {}

  @Post('login')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @HttpCode(HttpStatus.ACCEPTED)
  async login(@Body() dto: CustomerLoginDto) {
    await this.portal.requestCode(dto.document);
    return { ok: true };
  }

  @Post('verify')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  async verify(
    @Body() dto: CustomerVerifyDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const session = await this.portal.verify(dto.document, dto.code);
    setCustomerCookie(res, session.token, session.expiresAt);
    return { ok: true };
  }

  @Get('me')
  @UseGuards(CustomerSessionGuard)
  @Header('Cache-Control', 'no-store')
  me(@CurrentCustomer() customer: { id: string }) {
    return this.portal.me(customer.id);
  }

  @Post('maintenance/:id/request')
  @UseGuards(CustomerSessionGuard)
  @HttpCode(HttpStatus.NO_CONTENT)
  requestMaintenance(
    @CurrentCustomer() customer: { id: string },
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.portal.requestMaintenance(customer.id, id);
  }

  @Post('logout')
  @UseGuards(CustomerSessionGuard)
  @HttpCode(HttpStatus.NO_CONTENT)
  async logout(
    @CurrentCustomer() customer: { sessionId: string },
    @Res({ passthrough: true }) res: Response,
  ) {
    await this.portal.logout(customer.sessionId);
    clearCustomerCookie(res);
  }
}

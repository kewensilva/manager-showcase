import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Public } from '../../common/decorators/public.decorator';
import { AcceptInviteDto, InviteTokenDto } from './dto/accept-invite.dto';
import { InvitesService } from './invites.service';

const INVITE_THROTTLE = { default: { limit: 10, ttl: 60_000 } };

/**
 * Rotas públicas usadas pela tela de aceite de convite. O token vai no corpo
 * (nunca na URL) para não aparecer em logs de acesso.
 */
@Public()
@Throttle(INVITE_THROTTLE)
@Controller('auth/invites')
export class InvitesController {
  constructor(private readonly invites: InvitesService) {}

  @Post('preview')
  @HttpCode(HttpStatus.OK)
  preview(@Body() dto: InviteTokenDto) {
    return this.invites.preview(dto.token);
  }

  @Post('accept')
  @HttpCode(HttpStatus.OK)
  accept(@Body() dto: AcceptInviteDto) {
    return this.invites.accept(dto.token, {
      name: dto.name,
      password: dto.password,
    });
  }
}

import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
  UnauthorizedException,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import type { AuthUser } from '../../common/auth/auth-user';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { AuthService, SessionView } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { SwitchTenantDto } from './dto/switch-tenant.dto';
import {
  clearRefreshCookie,
  readRefreshCookie,
  setRefreshCookie,
} from './refresh-cookie';

const LOGIN_THROTTLE = { default: { limit: 10, ttl: 60_000 } };

function clientMeta(req: Request) {
  return { ip: req.ip, userAgent: req.headers['user-agent'] };
}

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @Throttle(LOGIN_THROTTLE)
  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(
    @Body() dto: LoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<SessionView> {
    const issued = await this.auth.login(
      dto.email,
      dto.password,
      dto.tenantId,
      clientMeta(req),
    );
    setRefreshCookie(res, issued.refreshToken, issued.refreshExpiresAt);
    return issued.session;
  }

  @Public()
  @Throttle(LOGIN_THROTTLE)
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<SessionView> {
    const token = readRefreshCookie(req);
    if (!token) throw new UnauthorizedException('Sessão ausente');
    try {
      const issued = await this.auth.refresh(token, clientMeta(req));
      setRefreshCookie(res, issued.refreshToken, issued.refreshExpiresAt);
      return issued.session;
    } catch (error) {
      clearRefreshCookie(res);
      throw error;
    }
  }

  @Public()
  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  async logout(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    const token = readRefreshCookie(req);
    if (token) await this.auth.logout(token);
    clearRefreshCookie(res);
  }

  /** Troca a loja ativa; retorna novo access token para ela. */
  @Post('switch-tenant')
  @HttpCode(HttpStatus.OK)
  switchTenant(
    @CurrentUser() user: AuthUser,
    @Body() dto: SwitchTenantDto,
    @Req() req: Request,
  ): Promise<SessionView> {
    const token = readRefreshCookie(req);
    if (!token) throw new UnauthorizedException('Sessão ausente');
    return this.auth.switchTenant(user.userId, token, dto.tenantId);
  }

  @Get('me')
  me(@CurrentUser() user: AuthUser) {
    return this.auth.me(user.userId, user.activeTenantId);
  }
}

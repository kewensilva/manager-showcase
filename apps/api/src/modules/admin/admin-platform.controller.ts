import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import type { AuthUser } from '../../common/auth/auth-user';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { PlatformAdmin } from '../../common/decorators/platform-admin.decorator';
import { PrismaService } from '../../database/prisma.service';
import { Audited } from '../audit/audited.decorator';
import { AdminUsersService } from './admin-users.service';
import {
  InvitePlatformAdminDto,
  ListAuditLogsQueryDto,
  ListUsersQueryDto,
  UpdateUserStatusDto,
} from './dto/members.dto';

/** Recursos globais da plataforma: catálogo, usuários, auditoria, indicadores. */
@PlatformAdmin()
@Controller('admin')
export class AdminPlatformController {
  constructor(
    private readonly users: AdminUsersService,
    private readonly prisma: PrismaService,
  ) {}

  @Get('dashboard')
  dashboard() {
    return this.users.dashboard();
  }

  @Get('templates')
  templates() {
    return this.prisma.template.findMany({
      orderBy: { name: 'asc' },
      include: { versions: { orderBy: { version: 'desc' } } },
    });
  }

  @Get('plans')
  plans() {
    return this.prisma.plan.findMany({
      where: { isActive: true },
      orderBy: { priceMonthly: 'asc' },
    });
  }

  @Get('users')
  listUsers(@Query() query: ListUsersQueryDto) {
    return this.users.listUsers(query);
  }

  @Patch('users/:id/status')
  @Audited({
    action: 'user.status.update',
    entityType: 'User',
    includeBody: true,
  })
  updateUserStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateUserStatusDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.users.updateUserStatus(id, dto.status, user.userId);
  }

  /** Convida um novo Super Admin. */
  @Post('invites')
  invitePlatformAdmin(
    @Body() dto: InvitePlatformAdminDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.users.invitePlatformAdmin(dto.email, user.userId);
  }

  @Get('audit-logs')
  auditLogs(@Query() query: ListAuditLogsQueryDto) {
    return this.users.auditLogs(query);
  }
}

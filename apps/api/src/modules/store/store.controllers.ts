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
import { StoreAccess } from '../../common/decorators/store-access.decorator';
import { MembershipRole } from '../../generated/prisma/enums';
import { UpdateStoreSettingsDto } from '../admin/dto/storefront.dto';
import { Audited } from '../audit/audited.decorator';
import {
  InviteTeamMemberDto,
  ListLeadsQueryDto,
  UpdateLeadStatusDto,
  UpdateMemberRoleDto,
} from './dto/store.dto';
import { StoreAccountService } from './store-account.service';
import { StoreLeadsService } from './store-leads.service';

/** Leads da loja ativa. Administradores e operadores têm acesso. */
@StoreAccess()
@Controller('store/leads')
export class StoreLeadsController {
  constructor(private readonly leads: StoreLeadsService) {}

  @Get()
  list(@Query() query: ListLeadsQueryDto) {
    return this.leads.list(query);
  }

  @Get(':id')
  get(@Param('id', ParseUUIDPipe) id: string) {
    return this.leads.get(id);
  }

  /** Exclusão a pedido do titular (LGPD): só administradores. */
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @StoreAccess(MembershipRole.STORE_ADMIN)
  @Audited({ action: 'lead.delete', entityType: 'Lead' })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.leads.remove(id);
  }

  @Patch(':id/status')
  @Audited({
    action: 'lead.status.update',
    entityType: 'Lead',
    includeBody: true,
  })
  updateStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateLeadStatusDto,
  ) {
    return this.leads.updateStatus(id, dto.status);
  }
}

/** Visão geral da loja (todos os membros). */
@StoreAccess()
@Controller('store')
export class StoreOverviewController {
  constructor(private readonly account: StoreAccountService) {}

  @Get('overview')
  overview() {
    return this.account.overview();
  }
}

/** Dados comerciais: só administradores da loja. */
@StoreAccess(MembershipRole.STORE_ADMIN)
@Controller('store/settings')
export class StoreSettingsController {
  constructor(private readonly account: StoreAccountService) {}

  @Get()
  get() {
    return this.account.settings();
  }

  @Put()
  @Audited({
    action: 'settings.update',
    entityType: 'StoreSettings',
    includeBody: true,
  })
  update(@Body() dto: UpdateStoreSettingsDto) {
    return this.account.updateSettings(dto);
  }
}

/** Equipe da loja: só administradores. */
@StoreAccess(MembershipRole.STORE_ADMIN)
@Controller('store/team')
export class StoreTeamController {
  constructor(private readonly account: StoreAccountService) {}

  @Get()
  team() {
    return this.account.team();
  }

  /** Convite por e-mail (auditado pelo InvitesService). */
  @Post('invites')
  invite(@Body() dto: InviteTeamMemberDto) {
    return this.account.invite(dto.email, dto.role);
  }

  @Delete('invites/:inviteId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Audited({
    action: 'invite.revoke',
    entityType: 'InviteToken',
    entityIdParam: 'inviteId',
  })
  revokeInvite(@Param('inviteId', ParseUUIDPipe) inviteId: string) {
    return this.account.revokeInvite(inviteId);
  }

  @Patch('members/:userId')
  @Audited({
    action: 'membership.role.update',
    entityType: 'User',
    entityIdParam: 'userId',
    includeBody: true,
  })
  updateRole(
    @Param('userId', ParseUUIDPipe) userId: string,
    @Body() dto: UpdateMemberRoleDto,
  ) {
    return this.account.updateRole(userId, dto.role);
  }

  @Delete('members/:userId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Audited({
    action: 'membership.remove',
    entityType: 'User',
    entityIdParam: 'userId',
  })
  removeMember(@Param('userId', ParseUUIDPipe) userId: string) {
    return this.account.removeMember(userId);
  }
}

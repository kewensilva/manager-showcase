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
import type { AuthUser } from '../../common/auth/auth-user';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { PlatformAdmin } from '../../common/decorators/platform-admin.decorator';
import { Audited } from '../audit/audited.decorator';
import { AdminTenantsService } from './admin-tenants.service';
import { AdminUsersService } from './admin-users.service';
import { PublicationService } from './publication.service';
import { InviteMemberDto, UpdateSubscriptionDto } from './dto/members.dto';
import {
  ThemeUploadDto,
  UpdateStoreSettingsDto,
  UpdateStorefrontDto,
  UpdateThemeDto,
} from './dto/storefront.dto';
import {
  CreateTenantDto,
  ListTenantsQueryDto,
  UpdateTenantDto,
  UpdateTenantStatusDto,
} from './dto/tenant.dto';

const tenantAudit = (action: string, entityType = 'Tenant') => ({
  action,
  entityType,
  entityIdParam: 'tenantId',
  tenantIdParam: 'tenantId',
  includeBody: true,
});

/** Lojas e tudo o que pertence a elas, na visão do Super Admin. */
@PlatformAdmin()
@Controller('admin/tenants')
export class AdminTenantsController {
  constructor(
    private readonly tenants: AdminTenantsService,
    private readonly users: AdminUsersService,
    private readonly publication: PublicationService,
  ) {}

  @Get()
  list(@Query() query: ListTenantsQueryDto) {
    return this.tenants.list(query);
  }

  @Post()
  @Audited({
    action: 'tenant.create',
    entityType: 'Tenant',
    entityIdFromResult: true,
    includeBody: true,
  })
  create(@Body() dto: CreateTenantDto) {
    return this.tenants.create(dto);
  }

  @Get(':tenantId')
  get(@Param('tenantId', ParseUUIDPipe) tenantId: string) {
    return this.tenants.get(tenantId);
  }

  @Patch(':tenantId')
  @Audited(tenantAudit('tenant.update'))
  update(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Body() dto: UpdateTenantDto,
  ) {
    return this.tenants.update(tenantId, dto);
  }

  @Patch(':tenantId/status')
  @Audited(tenantAudit('tenant.status.update'))
  updateStatus(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Body() dto: UpdateTenantStatusDto,
  ) {
    return this.tenants.updateStatus(tenantId, dto.status);
  }

  @Put(':tenantId/storefront')
  @Audited(tenantAudit('storefront.template.update', 'Storefront'))
  updateStorefront(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Body() dto: UpdateStorefrontDto,
  ) {
    return this.tenants.updateStorefront(tenantId, dto);
  }

  // ─── Publicação ─────────────────────────────────────────────────────────

  /** Requisitos para publicar e status atual da vitrine. */
  @Get(':tenantId/publication')
  checklist(@Param('tenantId', ParseUUIDPipe) tenantId: string) {
    return this.publication.checklist(tenantId);
  }

  @Post(':tenantId/storefront/publish')
  @HttpCode(HttpStatus.OK)
  @Audited({
    ...tenantAudit('storefront.publish', 'Storefront'),
    includeBody: false,
  })
  publish(@Param('tenantId', ParseUUIDPipe) tenantId: string) {
    return this.publication.publish(tenantId);
  }

  @Post(':tenantId/storefront/unpublish')
  @HttpCode(HttpStatus.OK)
  @Audited({
    ...tenantAudit('storefront.unpublish', 'Storefront'),
    includeBody: false,
  })
  unpublish(@Param('tenantId', ParseUUIDPipe) tenantId: string) {
    return this.publication.unpublish(tenantId);
  }

  @Put(':tenantId/theme')
  @Audited(tenantAudit('theme.update', 'TenantTheme'))
  updateTheme(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Body() dto: UpdateThemeDto,
  ) {
    return this.tenants.updateTheme(tenantId, dto);
  }

  /** URL pré-assinada para o navegador enviar logo, banner ou favicon. */
  @Post(':tenantId/theme/uploads')
  presignThemeUpload(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Body() dto: ThemeUploadDto,
  ) {
    return this.tenants.presignThemeUpload(tenantId, dto);
  }

  @Put(':tenantId/settings')
  @Audited(tenantAudit('settings.update', 'StoreSettings'))
  updateSettings(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Body() dto: UpdateStoreSettingsDto,
  ) {
    return this.tenants.updateSettings(tenantId, dto);
  }

  @Put(':tenantId/subscription')
  @Audited(tenantAudit('subscription.update', 'Subscription'))
  updateSubscription(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Body() dto: UpdateSubscriptionDto,
  ) {
    return this.tenants.updateSubscription(tenantId, dto);
  }

  // ─── Membros e convites ─────────────────────────────────────────────────

  @Get(':tenantId/members')
  async members(@Param('tenantId', ParseUUIDPipe) tenantId: string) {
    await this.tenants.ensureTenant(tenantId);
    return this.users.members(tenantId);
  }

  /** Convida por e-mail (o convite é auditado pelo InvitesService). */
  @Post(':tenantId/invites')
  async invite(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Body() dto: InviteMemberDto,
    @CurrentUser() user: AuthUser,
  ) {
    await this.tenants.ensureTenant(tenantId);
    return this.users.inviteMember(tenantId, dto.email, dto.role, user.userId);
  }

  @Delete(':tenantId/invites/:inviteId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Audited({
    action: 'invite.revoke',
    entityType: 'InviteToken',
    entityIdParam: 'inviteId',
    tenantIdParam: 'tenantId',
  })
  revokeInvite(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('inviteId', ParseUUIDPipe) inviteId: string,
  ) {
    return this.users.revokeInvite(tenantId, inviteId);
  }

  @Delete(':tenantId/members/:userId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Audited({
    action: 'membership.remove',
    entityType: 'User',
    entityIdParam: 'userId',
    tenantIdParam: 'tenantId',
  })
  removeMember(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('userId', ParseUUIDPipe) userId: string,
  ) {
    return this.users.removeMember(tenantId, userId);
  }
}

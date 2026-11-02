import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { InvitesModule } from '../invites/invites.module';
import { AdminPlatformController } from './admin-platform.controller';
import { AdminTenantsController } from './admin-tenants.controller';
import { AdminTenantsService } from './admin-tenants.service';
import { AdminUsersService } from './admin-users.service';
import { PublicationService } from './publication.service';

/** Rotas /admin do Super Admin (Master Admin). */
@Module({
  imports: [AuthModule, InvitesModule],
  controllers: [AdminTenantsController, AdminPlatformController],
  providers: [AdminTenantsService, AdminUsersService, PublicationService],
})
export class AdminModule {}

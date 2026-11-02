import { UseGuards, applyDecorators } from '@nestjs/common';
import { PlatformAdminGuard } from '../guards/platform-admin.guard';

/** Restringe a rota (ou controller) ao Super Admin. */
export const PlatformAdmin = () =>
  applyDecorators(UseGuards(PlatformAdminGuard));

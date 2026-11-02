import { SetMetadata, UseGuards, applyDecorators } from '@nestjs/common';
import { MembershipRole } from '../../generated/prisma/enums';
import {
  STORE_ROLES_KEY,
  StoreAccessGuard,
} from '../guards/store-access.guard';

/**
 * Exige vínculo ativo com a loja selecionada na sessão e define o tenant da
 * requisição. Sem papéis informados, qualquer membro da loja tem acesso.
 */
export const StoreAccess = (...roles: MembershipRole[]) =>
  applyDecorators(
    SetMetadata(
      STORE_ROLES_KEY,
      roles.length > 0 ? roles : Object.values(MembershipRole),
    ),
    UseGuards(StoreAccessGuard),
  );

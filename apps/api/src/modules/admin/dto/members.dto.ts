import { Transform, Type } from 'class-transformer';
import {
  IsDate,
  IsEmail,
  IsEnum,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';
import {
  MembershipRole,
  SubscriptionStatus,
  UserStatus,
} from '../../../generated/prisma/enums';
import { PaginationQueryDto } from './pagination.dto';

const lower = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim().toLowerCase() : value;

export class InviteMemberDto {
  @Transform(lower)
  @IsEmail()
  @MaxLength(254)
  email!: string;

  @IsEnum(MembershipRole)
  role!: MembershipRole;
}

export class InvitePlatformAdminDto {
  @Transform(lower)
  @IsEmail()
  @MaxLength(254)
  email!: string;
}

export class ListUsersQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;
}

export class UpdateUserStatusDto {
  @IsIn([UserStatus.ACTIVE, UserStatus.BLOCKED])
  status!: typeof UserStatus.ACTIVE | typeof UserStatus.BLOCKED;
}

export class UpdateSubscriptionDto {
  @IsUUID()
  planId!: string;

  @IsIn([SubscriptionStatus.TRIAL, SubscriptionStatus.ACTIVE])
  status!: typeof SubscriptionStatus.TRIAL | typeof SubscriptionStatus.ACTIVE;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  startsAt?: Date;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  endsAt?: Date;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string;
}

export class ListAuditLogsQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsUUID()
  tenantId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  action?: string;
}

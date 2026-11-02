import { IsEnum, IsOptional } from 'class-validator';
import { LeadStatus } from '../../../generated/prisma/enums';

export class ListLeadsQueryDto {
  @IsOptional()
  @IsEnum(LeadStatus)
  status?: LeadStatus;
}

export class UpdateLeadStatusDto {
  @IsEnum(LeadStatus)
  status!: LeadStatus;
}

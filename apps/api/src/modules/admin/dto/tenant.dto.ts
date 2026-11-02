import { Transform } from 'class-transformer';
import {
  IsEnum,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { TenantStatus } from '../../../generated/prisma/enums';
import { PaginationQueryDto } from './pagination.dto';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class ListTenantsQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  @Transform(trim)
  search?: string;

  @IsOptional()
  @IsEnum(TenantStatus)
  status?: TenantStatus;
}

export class CreateTenantDto {
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  @Transform(trim)
  name!: string;

  /** Gera o subdomínio. Padrão: derivado do nome. Imutável depois de criado. */
  @IsOptional()
  @IsString()
  @Matches(/^[a-z0-9]+(-[a-z0-9]+)*$/, {
    message: 'slug deve ter letras minúsculas, números e hífens',
  })
  @MinLength(3)
  @MaxLength(63)
  slug?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  @Transform(trim)
  legalName?: string;

  /** CPF (11) ou CNPJ (14) dígitos; pontuação é removida. */
  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.replace(/\D/g, '') : value,
  )
  @Matches(/^(\d{11}|\d{14})$/, { message: 'documento deve ser CPF ou CNPJ' })
  document?: string;
}

export class UpdateTenantDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  @Transform(trim)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  @Transform(trim)
  legalName?: string;

  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.replace(/\D/g, '') : value,
  )
  @Matches(/^(\d{11}|\d{14})$/, { message: 'documento deve ser CPF ou CNPJ' })
  document?: string;
}

export class UpdateTenantStatusDto {
  @IsEnum(TenantStatus)
  status!: TenantStatus;
}

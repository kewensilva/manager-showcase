import type { ProductSort } from '@manager-showcase/shared/contracts';
import { Transform, Type } from 'class-transformer';
import {
  Equals,
  IsEmail,
  IsEnum,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
} from 'class-validator';
import { ProductCategory } from '../../../generated/prisma/enums';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() || undefined : value;

const SORTS: ProductSort[] = [
  'recent',
  'price_asc',
  'price_desc',
  'range_desc',
];

export class PublicProductsQueryDto {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(80)
  search?: string;

  @IsOptional()
  @IsEnum(ProductCategory)
  category?: ProductCategory;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  minPrice?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  maxPrice?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  minRangeKm?: number;

  @IsOptional()
  @IsIn(SORTS)
  sort: ProductSort = 'recent';

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(48)
  pageSize = 12;
}

export class CreatePublicLeadDto {
  @Transform(trim)
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name!: string;

  @IsOptional()
  @Transform(trim)
  @IsEmail()
  @MaxLength(254)
  email?: string;

  /** Telefone com DDD; pontuação é removida. */
  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.replace(/\D/g, '') || undefined : value,
  )
  @Matches(/^\d{10,13}$/, { message: 'telefone deve ter DDD e número' })
  phone?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(2000)
  message?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  productSlug?: string;

  /** Aceite da política de privacidade (LGPD). */
  @Equals(true, { message: 'é preciso aceitar a política de privacidade' })
  consent!: true;

  /** Campo-armadilha: humanos não veem, robôs preenchem. */
  @IsOptional()
  @IsString()
  @MaxLength(500)
  website?: string;

  /** Exige e-mail ou telefone (o banco também garante). */
  @ValidateIf((dto: CreatePublicLeadDto) => !dto.email && !dto.phone)
  @IsString({ message: 'informe e-mail ou telefone' })
  readonly contact?: never;
}

export class WhatsappClickDto {
  @IsOptional()
  @IsString()
  @MaxLength(200)
  productSlug?: string;
}

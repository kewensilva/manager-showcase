import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsEnum,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
  ValidateNested,
  ValidationArguments,
  ValidatorConstraint,
  ValidatorConstraintInterface,
  Validate,
} from 'class-validator';
import {
  SPEC_COLUMNS,
  type SpecValues,
  validateSpecValues,
} from '@manager-showcase/shared/vehicle';
import {
  AddonKind,
  ProductCategory,
  ProductCondition,
  ProductStatus,
  ServiceType,
} from '../../../generated/prisma/enums';
import { IMAGE_CONTENT_TYPES } from '../../storage/storage.service';
import { PaginationQueryDto } from '../../admin/dto/pagination.dto';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;
const trimOrNull = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() || null : value;

export class ListStoreProductsQueryDto extends PaginationQueryDto {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(80)
  search?: string;

  @IsOptional()
  @IsEnum(ProductStatus)
  status?: ProductStatus;

  @IsOptional()
  @IsEnum(ProductCategory)
  category?: ProductCategory;
}

export class SpecExtraDto {
  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(60)
  label!: string;

  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  value!: string;
}

/**
 * Ficha técnica detalhada, validada pelo catálogo de libs/shared/vehicle.
 * As colunas próprias (autonomia, potência…) vêm nos campos do DTO, não aqui.
 */
@ValidatorConstraint({ name: 'specDetails' })
export class SpecDetailsConstraint implements ValidatorConstraintInterface {
  private errors: string[] = [];

  validate(value: unknown): boolean {
    this.errors = validateSpecValues(value);
    if (!this.errors.length) {
      const columns = Object.keys(value as object).filter((key) =>
        (SPEC_COLUMNS as readonly string[]).includes(key),
      );
      this.errors = columns.map(
        (key) => `${key} deve ser enviado fora de details`,
      );
    }
    return this.errors.length === 0;
  }

  defaultMessage(args: ValidationArguments): string {
    return `${args.property}: ${this.errors.join('; ')}`;
  }
}

/** Especificações técnicas. `null` limpa o campo. */
export class SpecificationDto {
  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(9999)
  batteryKwh?: number | null;

  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsInt()
  @Min(0)
  @Max(10000)
  rangeKm?: number | null;

  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsInt()
  @Min(0)
  @Max(1000)
  topSpeedKmh?: number | null;

  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsInt()
  @Min(0)
  @Max(1_000_000)
  motorPowerW?: number | null;

  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsNumber({ maxDecimalPlaces: 1 })
  @Min(0)
  @Max(999)
  chargingTimeHours?: number | null;

  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsNumber({ maxDecimalPlaces: 1 })
  @Min(0)
  @Max(99999)
  weightKg?: number | null;

  /** Substitui a ficha detalhada inteira; `null` em um campo = não informado. */
  @IsOptional()
  @Validate(SpecDetailsConstraint)
  details?: SpecValues;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => SpecExtraDto)
  extra?: SpecExtraDto[];
}

export class CreateProductDto {
  @Transform(trim)
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name!: string;

  /** Parte final da URL na vitrine. Padrão: gerado a partir do nome. */
  @IsOptional()
  @Matches(/^[a-z0-9]+(-[a-z0-9]+)*$/, {
    message: 'slug deve ter letras minúsculas, números e hífens',
  })
  @MaxLength(120)
  slug?: string;

  @IsOptional()
  @Transform(trimOrNull)
  @ValidateIf((_, v) => v !== null)
  @IsString()
  @MaxLength(60)
  brand?: string | null;

  @IsOptional()
  @Transform(trimOrNull)
  @ValidateIf((_, v) => v !== null)
  @IsString()
  @MaxLength(60)
  model?: string | null;

  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsInt()
  @Min(1900)
  @Max(2100)
  year?: number | null;

  @IsEnum(ProductCategory)
  category!: ProductCategory;

  @IsOptional()
  @IsEnum(ProductCondition)
  condition?: ProductCondition;

  /** Em reais; `null` = preço sob consulta. */
  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(9_999_999)
  price?: number | null;

  @IsOptional()
  @Transform(trimOrNull)
  @ValidateIf((_, v) => v !== null)
  @IsString()
  @MaxLength(5000)
  description?: string | null;

  @IsOptional()
  @IsBoolean()
  featured?: boolean;

  @IsOptional()
  @ValidateNested()
  @Type(() => SpecificationDto)
  specification?: SpecificationDto;
}

export class UpdateProductDto {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name?: string;

  @IsOptional()
  @Matches(/^[a-z0-9]+(-[a-z0-9]+)*$/, {
    message: 'slug deve ter letras minúsculas, números e hífens',
  })
  @MaxLength(120)
  slug?: string;

  @IsOptional()
  @Transform(trimOrNull)
  @ValidateIf((_, v) => v !== null)
  @IsString()
  @MaxLength(60)
  brand?: string | null;

  @IsOptional()
  @Transform(trimOrNull)
  @ValidateIf((_, v) => v !== null)
  @IsString()
  @MaxLength(60)
  model?: string | null;

  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsInt()
  @Min(1900)
  @Max(2100)
  year?: number | null;

  @IsOptional()
  @IsEnum(ProductCategory)
  category?: ProductCategory;

  @IsOptional()
  @IsEnum(ProductCondition)
  condition?: ProductCondition;

  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(9_999_999)
  price?: number | null;

  @IsOptional()
  @Transform(trimOrNull)
  @ValidateIf((_, v) => v !== null)
  @IsString()
  @MaxLength(5000)
  description?: string | null;

  @IsOptional()
  @IsBoolean()
  featured?: boolean;

  @IsOptional()
  @ValidateNested()
  @Type(() => SpecificationDto)
  specification?: SpecificationDto;
}

export class UpdateProductStatusDto {
  @IsEnum(ProductStatus)
  status!: ProductStatus;
}

export class ProductImageUploadDto {
  @IsIn(Object.keys(IMAGE_CONTENT_TYPES).filter((t) => t !== 'image/x-icon'))
  contentType!: string;
}

export class AddProductImageDto {
  @IsString()
  @MaxLength(300)
  storageKey!: string;

  @IsOptional()
  @Transform(trimOrNull)
  @ValidateIf((_, v) => v !== null)
  @IsString()
  @MaxLength(200)
  altText?: string | null;
}

export class UpdateProductImageDto {
  @IsOptional()
  @Transform(trimOrNull)
  @ValidateIf((_, v) => v !== null)
  @IsString()
  @MaxLength(200)
  altText?: string | null;

  /** Cor do configurador; `null` = foto geral (vale para todas as cores). */
  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsUUID()
  colorId?: string | null;
}

/** Máximos do configurador por veículo. */
export const MAX_COLORS = 12;
export const MAX_ADDONS = 30;

/** Cor do configurador. Sem `id`, é criada; ids omitidos no envio são apagados. */
export class ProductColorDto {
  @IsOptional()
  @IsUUID()
  id?: string;

  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(40)
  name!: string;

  @Matches(/^#[0-9A-Fa-f]{6}$/, {
    message: 'hex deve ser uma cor como #1F2937',
  })
  hex!: string;

  /** Acréscimo em reais sobre o preço do veículo. */
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(999_999)
  priceDelta!: number;

  @IsOptional()
  @IsBoolean()
  isDefault?: boolean;
}

/** Acessório ou serviço. Sem `id`, é criado; ids omitidos no envio são apagados. */
export class ProductAddonDto {
  @IsOptional()
  @IsUUID()
  id?: string;

  @IsEnum(AddonKind)
  kind!: AddonKind;

  /** Só para serviços. */
  @IsOptional()
  @ValidateIf((dto: ProductAddonDto, v) => v !== null && dto.kind === 'SERVICE')
  @IsEnum(ServiceType)
  serviceType?: ServiceType | null;

  @Transform(trim)
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  name!: string;

  @IsOptional()
  @Transform(trimOrNull)
  @ValidateIf((_, v) => v !== null)
  @IsString()
  @MaxLength(300)
  description?: string | null;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(999_999)
  price!: number;

  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsInt()
  @Min(1)
  @Max(120)
  months?: number | null;

  @IsOptional()
  @IsBoolean()
  active?: boolean;
}

/** Substitui cores e adicionais do veículo, na ordem enviada. */
export class SaveCustomizationDto {
  @IsArray()
  @ArrayMaxSize(MAX_COLORS)
  @ValidateNested({ each: true })
  @Type(() => ProductColorDto)
  colors!: ProductColorDto[];

  @IsArray()
  @ArrayMaxSize(MAX_ADDONS)
  @ValidateNested({ each: true })
  @Type(() => ProductAddonDto)
  addons!: ProductAddonDto[];
}

export class ReorderImagesDto {
  /** Todos os ids das imagens do produto, na nova ordem (o primeiro é a capa). */
  @IsArray()
  @ArrayUnique()
  @ArrayMaxSize(50)
  @IsUUID('all', { each: true })
  imageIds!: string[];
}

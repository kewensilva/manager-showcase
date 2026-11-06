import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  Equals,
  IsArray,
  IsDateString,
  IsEmail,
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
  Validate,
  ValidateIf,
  ValidateNested,
  ValidatorConstraint,
  ValidatorConstraintInterface,
} from 'class-validator';
import {
  MaintenanceStatus,
  ServiceItemKind,
  ServiceOrderStatus,
  ServiceOrderType,
  WarrantyClaimStatus,
} from '../../../generated/prisma/enums';
import { PaginationQueryDto } from '../../admin/dto/pagination.dto';
import { isValidCpf } from '../sale-plan';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;
const trimOrNull = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() || null : value;
const digits = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.replace(/\D/g, '') : value;
const digitsOrNull = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.replace(/\D/g, '') || null : value;

@ValidatorConstraint({ name: 'cpf' })
class CpfConstraint implements ValidatorConstraintInterface {
  validate(value: unknown): boolean {
    return typeof value === 'string' && isValidCpf(value);
  }
  defaultMessage(): string {
    return 'CPF inválido';
  }
}

export class SearchQueryDto extends PaginationQueryDto {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(80)
  search?: string;
}

// ─── Clientes ────────────────────────────────────────────────────────────────

export class CustomerDto {
  @Transform(trim)
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name!: string;

  @Transform(digits)
  @Validate(CpfConstraint)
  document!: string;

  @IsOptional()
  @Transform(trimOrNull)
  @ValidateIf((_, v) => v !== null)
  @IsEmail()
  @MaxLength(254)
  email?: string | null;

  @IsOptional()
  @Transform(digitsOrNull)
  @ValidateIf((_, v) => v !== null)
  @Matches(/^\d{10,13}$/, { message: 'telefone deve ter DDD e número' })
  phone?: string | null;

  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsDateString({ strict: true })
  birthDate?: string | null;

  @IsOptional()
  @Transform(trimOrNull)
  @ValidateIf((_, v) => v !== null)
  @IsString()
  @MaxLength(200)
  addressLine?: string | null;

  @IsOptional()
  @Transform(trimOrNull)
  @ValidateIf((_, v) => v !== null)
  @IsString()
  @MaxLength(80)
  city?: string | null;

  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toUpperCase() || null : value,
  )
  @ValidateIf((_, v) => v !== null)
  @Matches(/^[A-Z]{2}$/, { message: 'UF com 2 letras' })
  state?: string | null;

  @IsOptional()
  @Transform(digitsOrNull)
  @ValidateIf((_, v) => v !== null)
  @Matches(/^\d{8}$/, { message: 'CEP com 8 dígitos' })
  postalCode?: string | null;

  @IsOptional()
  @Transform(trimOrNull)
  @ValidateIf((_, v) => v !== null)
  @IsString()
  @MaxLength(2000)
  notes?: string | null;

  /** O cliente autorizou o tratamento dos dados (LGPD). */
  @Equals(true, { message: 'registre o aceite do cliente (LGPD)' })
  consent!: true;
}

export class UpdateCustomerDto {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name?: string;

  @IsOptional()
  @Transform(trimOrNull)
  @ValidateIf((_, v) => v !== null)
  @IsEmail()
  email?: string | null;

  @IsOptional()
  @Transform(digitsOrNull)
  @ValidateIf((_, v) => v !== null)
  @Matches(/^\d{10,13}$/, { message: 'telefone deve ter DDD e número' })
  phone?: string | null;

  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsDateString({ strict: true })
  birthDate?: string | null;

  @IsOptional()
  @Transform(trimOrNull)
  @ValidateIf((_, v) => v !== null)
  @IsString()
  @MaxLength(200)
  addressLine?: string | null;

  @IsOptional()
  @Transform(trimOrNull)
  @ValidateIf((_, v) => v !== null)
  @IsString()
  @MaxLength(80)
  city?: string | null;

  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toUpperCase() || null : value,
  )
  @ValidateIf((_, v) => v !== null)
  @Matches(/^[A-Z]{2}$/, { message: 'UF com 2 letras' })
  state?: string | null;

  @IsOptional()
  @Transform(digitsOrNull)
  @ValidateIf((_, v) => v !== null)
  @Matches(/^\d{8}$/, { message: 'CEP com 8 dígitos' })
  postalCode?: string | null;

  @IsOptional()
  @Transform(trimOrNull)
  @ValidateIf((_, v) => v !== null)
  @IsString()
  @MaxLength(2000)
  notes?: string | null;
}

// ─── Vendas ──────────────────────────────────────────────────────────────────

export class CreateSaleDto {
  /** Cliente existente, ou `customer` para cadastrar na hora. */
  @IsOptional()
  @IsUUID()
  customerId?: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => CustomerDto)
  customer?: CustomerDto;

  /** Lead de origem: traz produto e configuração, e vira CONVERTED. */
  @IsOptional()
  @IsUUID()
  leadId?: string;

  @IsOptional()
  @IsUUID()
  productId?: string;

  /** Padrão: nome do produto. */
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  vehicleName?: string;

  @IsOptional()
  @Transform(trimOrNull)
  @ValidateIf((_, v) => v !== null)
  @IsString()
  @MaxLength(60)
  colorName?: string | null;

  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toUpperCase() || null : value,
  )
  @ValidateIf((_, v) => v !== null)
  @Matches(/^[A-HJ-NPR-Z0-9]{8,17}$/, {
    message: 'chassi com 8 a 17 letras e números (sem I, O e Q)',
  })
  vin?: string | null;

  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string'
      ? value.replace(/[\s-]/g, '').toUpperCase() || null
      : value,
  )
  @ValidateIf((_, v) => v !== null)
  @Matches(/^[A-Z]{3}\d[A-Z0-9]\d{2}$/, { message: 'placa inválida' })
  plate?: string | null;

  @IsOptional()
  @Transform(trimOrNull)
  @ValidateIf((_, v) => v !== null)
  @IsString()
  @MaxLength(60)
  batterySerial?: string | null;

  @IsDateString({ strict: true })
  soldAt!: string;

  @IsOptional()
  @Transform(trimOrNull)
  @ValidateIf((_, v) => v !== null)
  @IsString()
  @MaxLength(40)
  invoiceNumber?: string | null;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(9_999_999)
  total!: number;

  @IsOptional()
  @Transform(trimOrNull)
  @ValidateIf((_, v) => v !== null)
  @IsString()
  @MaxLength(2000)
  notes?: string | null;
}

export class UpdateSaleDto {
  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toUpperCase() || null : value,
  )
  @ValidateIf((_, v) => v !== null)
  @Matches(/^[A-HJ-NPR-Z0-9]{8,17}$/, {
    message: 'chassi com 8 a 17 letras e números (sem I, O e Q)',
  })
  vin?: string | null;

  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string'
      ? value.replace(/[\s-]/g, '').toUpperCase() || null
      : value,
  )
  @ValidateIf((_, v) => v !== null)
  @Matches(/^[A-Z]{3}\d[A-Z0-9]\d{2}$/, { message: 'placa inválida' })
  plate?: string | null;

  @IsOptional()
  @Transform(trimOrNull)
  @ValidateIf((_, v) => v !== null)
  @IsString()
  @MaxLength(60)
  batterySerial?: string | null;

  @IsOptional()
  @Transform(trimOrNull)
  @ValidateIf((_, v) => v !== null)
  @IsString()
  @MaxLength(40)
  invoiceNumber?: string | null;

  @IsOptional()
  @Transform(trimOrNull)
  @ValidateIf((_, v) => v !== null)
  @IsString()
  @MaxLength(2000)
  notes?: string | null;
}

// ─── Garantia ────────────────────────────────────────────────────────────────

export class WarrantiesQueryDto extends SearchQueryDto {
  /** active = vigentes; expiring = vencem em 30 dias; expired = vencidas. */
  @IsOptional()
  @IsIn(['active', 'expiring', 'expired'])
  filter?: 'active' | 'expiring' | 'expired';
}

export class CreateClaimDto {
  @Transform(trim)
  @IsString()
  @MinLength(3)
  @MaxLength(2000)
  description!: string;

  /** Abre uma OS de garantia ligada ao acionamento. */
  @IsOptional()
  openServiceOrder?: boolean;
}

export class UpdateClaimDto {
  @IsEnum(WarrantyClaimStatus)
  status!: WarrantyClaimStatus;

  @IsOptional()
  @Transform(trimOrNull)
  @ValidateIf((_, v) => v !== null)
  @IsString()
  @MaxLength(2000)
  resolution?: string | null;
}

// ─── Revisões ────────────────────────────────────────────────────────────────

export class MaintenanceQueryDto extends PaginationQueryDto {
  /**
   * upcoming = próximos 30 dias; overdue = vencidas; requested = pedidas no
   * portal; scheduled = agendadas; done = feitas.
   */
  @IsOptional()
  @IsIn(['upcoming', 'overdue', 'requested', 'scheduled', 'done'])
  filter?: 'upcoming' | 'overdue' | 'requested' | 'scheduled' | 'done';
}

export class UpdateMaintenanceDto {
  @IsIn([
    MaintenanceStatus.PENDING,
    MaintenanceStatus.SCHEDULED,
    MaintenanceStatus.DONE,
  ])
  status!: MaintenanceStatus;

  /** Obrigatório para SCHEDULED. */
  @ValidateIf((dto: UpdateMaintenanceDto) => dto.status === 'SCHEDULED')
  @IsDateString()
  scheduledFor?: string;
}

export class ReminderDto {
  @IsIn(['WHATSAPP'])
  channel!: 'WHATSAPP';
}

export class MaintenancePlanItemDto {
  @Transform(trim)
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  title!: string;

  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsInt()
  @Min(1)
  @Max(500_000)
  km?: number | null;

  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsInt()
  @Min(1)
  @Max(240)
  months?: number | null;

  @IsArray()
  @ArrayMaxSize(30)
  @IsString({ each: true })
  @MaxLength(80, { each: true })
  checklist!: string[];

  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(999_999)
  estimatedPrice?: number | null;
}

export class SaveMaintenancePlanDto {
  @IsArray()
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => MaintenancePlanItemDto)
  items!: MaintenancePlanItemDto[];
}

// ─── Ordens de serviço ───────────────────────────────────────────────────────

export class ServiceOrdersQueryDto extends SearchQueryDto {
  @IsOptional()
  @IsEnum(ServiceOrderStatus)
  status?: ServiceOrderStatus;

  /** Só as em aberto (tudo menos entregue e cancelada). */
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  open?: boolean;
}

export class CreateServiceOrderDto {
  @IsUUID()
  customerId!: string;

  @IsOptional()
  @IsUUID()
  saleId?: string;

  @IsEnum(ServiceOrderType)
  type!: ServiceOrderType;

  @Transform(trim)
  @IsString()
  @MinLength(3)
  @MaxLength(2000)
  complaint!: string;

  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsInt()
  @Min(0)
  @Max(1_000_000)
  odometerKm?: number | null;
}

export class UpdateServiceOrderDto {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MinLength(3)
  @MaxLength(2000)
  complaint?: string;

  @IsOptional()
  @Transform(trimOrNull)
  @ValidateIf((_, v) => v !== null)
  @IsString()
  @MaxLength(4000)
  diagnosis?: string | null;

  @IsOptional()
  @Transform(trimOrNull)
  @ValidateIf((_, v) => v !== null)
  @IsString()
  @MaxLength(4000)
  notes?: string | null;

  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsInt()
  @Min(0)
  @Max(1_000_000)
  odometerKm?: number | null;
}

export class UpdateServiceOrderStatusDto {
  @IsEnum(ServiceOrderStatus)
  status!: ServiceOrderStatus;
}

export class ServiceOrderItemDto {
  @IsEnum(ServiceItemKind)
  kind!: ServiceItemKind;

  @Transform(trim)
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  description!: string;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  @Max(10_000)
  quantity!: number;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(999_999)
  unitPrice!: number;
}

export class SaveServiceOrderItemsDto {
  @IsArray()
  @ArrayMaxSize(60)
  @ValidateNested({ each: true })
  @Type(() => ServiceOrderItemDto)
  items!: ServiceOrderItemDto[];
}

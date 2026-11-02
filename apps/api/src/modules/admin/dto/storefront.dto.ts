import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsIn,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  MinLength,
  ValidateIf,
} from 'class-validator';
import {
  IMAGE_CONTENT_TYPES,
  ImageContentType,
} from '../../storage/storage.service';

const HEX_COLOR = /^#[0-9A-Fa-f]{6}$/;

export class UpdateStorefrontDto {
  @IsUUID()
  templateVersionId!: string;

  @IsOptional()
  @IsString()
  @MaxLength(70)
  seoTitle?: string;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  seoDescription?: string;
}

export class UpdateThemeDto {
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  displayName!: string;

  @Matches(HEX_COLOR, { message: 'cor deve estar no formato #RRGGBB' })
  primaryColor!: string;

  @Matches(HEX_COLOR, { message: 'cor deve estar no formato #RRGGBB' })
  secondaryColor!: string;

  /** Chave retornada pelo upload; `null` remove a imagem. */
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsString()
  @MaxLength(300)
  logoKey?: string | null;

  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsString()
  @MaxLength(300)
  bannerKey?: string | null;

  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsString()
  @MaxLength(300)
  faviconKey?: string | null;

  /** Opções do configSchema da versão do template. */
  @IsOptional()
  @IsObject()
  settings?: Record<string, unknown>;
}

export const THEME_ASSET_KINDS = ['logo', 'banner', 'favicon'] as const;
export type ThemeAssetKind = (typeof THEME_ASSET_KINDS)[number];

export class ThemeUploadDto {
  @IsIn(THEME_ASSET_KINDS)
  kind!: ThemeAssetKind;

  @IsIn(Object.keys(IMAGE_CONTENT_TYPES))
  contentType!: ImageContentType;
}

const optionalTrim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() || null : value;

export class UpdateStoreSettingsDto {
  /** E.164 sem "+": DDI + DDD + número, ex.: 5511999990000. */
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @Transform(({ value }) =>
    typeof value === 'string' ? value.replace(/\D/g, '') || null : value,
  )
  @Matches(/^\d{12,13}$/, { message: 'WhatsApp deve ter DDI, DDD e número' })
  whatsappNumber?: string | null;

  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @Transform(optionalTrim)
  @IsString()
  @MaxLength(30)
  phone?: string | null;

  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @Transform(optionalTrim)
  @IsEmail()
  email?: string | null;

  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @Transform(optionalTrim)
  @IsString()
  @MaxLength(2000)
  about?: string | null;

  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @Transform(optionalTrim)
  @IsString()
  @MaxLength(200)
  addressLine?: string | null;

  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @Transform(optionalTrim)
  @IsString()
  @MaxLength(100)
  city?: string | null;

  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @Transform(optionalTrim)
  @Matches(/^[A-Z]{2}$/, { message: 'UF deve ter 2 letras maiúsculas' })
  state?: string | null;

  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @Transform(({ value }) =>
    typeof value === 'string' ? value.replace(/\D/g, '') || null : value,
  )
  @Matches(/^\d{8}$/, { message: 'CEP deve ter 8 dígitos' })
  postalCode?: string | null;

  @IsOptional()
  @IsObject()
  openingHours?: Record<string, string>;

  @IsOptional()
  @IsObject()
  socialLinks?: Record<string, string>;
}

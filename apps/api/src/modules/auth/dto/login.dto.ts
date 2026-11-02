import {
  IsEmail,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';

export class LoginDto {
  @IsEmail()
  @MaxLength(254)
  email!: string;

  @IsString()
  @MaxLength(200)
  password!: string;

  /** Loja a abrir; padrão: primeira loja do usuário. */
  @IsOptional()
  @IsUUID()
  tenantId?: string;
}

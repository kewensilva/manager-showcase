import { IsString, MaxLength, MinLength } from 'class-validator';

export class InviteTokenDto {
  @IsString()
  @MinLength(20)
  @MaxLength(200)
  token!: string;
}

export class AcceptInviteDto extends InviteTokenDto {
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name!: string;

  /** Nova senha (conta nova) ou senha atual (conta já ativa). */
  @IsString()
  @MinLength(10)
  @MaxLength(200)
  password!: string;
}

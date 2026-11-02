import { IsString, MaxLength } from 'class-validator';

export class AddDomainDto {
  /** Ex.: www.voltmotos.com.br (sem protocolo, caminho ou porta). */
  @IsString()
  @MaxLength(253)
  hostname!: string;
}

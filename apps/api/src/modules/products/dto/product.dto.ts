import { IsEnum, IsOptional } from 'class-validator';
import { ProductStatus } from '../../../generated/prisma/enums';

export class ListProductsQueryDto {
  @IsOptional()
  @IsEnum(ProductStatus)
  status?: ProductStatus;
}

export class UpdateProductStatusDto {
  @IsEnum(ProductStatus)
  status!: ProductStatus;
}

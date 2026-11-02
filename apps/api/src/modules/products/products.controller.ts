import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Query,
} from '@nestjs/common';
import { StoreAccess } from '../../common/decorators/store-access.decorator';
import { Audited } from '../audit/audited.decorator';
import {
  ListProductsQueryDto,
  UpdateProductStatusDto,
} from './dto/product.dto';
import { ProductsService } from './products.service';

@StoreAccess()
@Controller('store/products')
export class ProductsController {
  constructor(private readonly products: ProductsService) {}

  @Get()
  list(@Query() query: ListProductsQueryDto) {
    return this.products.list(query.status);
  }

  @Get(':id')
  get(@Param('id', ParseUUIDPipe) id: string) {
    return this.products.get(id);
  }

  @Patch(':id/status')
  @Audited({
    action: 'product.status.update',
    entityType: 'Product',
    includeBody: true,
  })
  updateStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateProductStatusDto,
  ) {
    return this.products.updateStatus(id, dto.status);
  }
}

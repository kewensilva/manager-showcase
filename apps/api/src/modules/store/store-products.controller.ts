import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { StoreAccess } from '../../common/decorators/store-access.decorator';
import { Audited } from '../audit/audited.decorator';
import {
  AddProductImageDto,
  CreateProductDto,
  ListStoreProductsQueryDto,
  ProductImageUploadDto,
  ReorderImagesDto,
  SaveCustomizationDto,
  UpdateProductDto,
  UpdateProductImageDto,
  UpdateProductStatusDto,
} from './dto/product.dto';
import { StoreProductsService } from './store-products.service';

/** Catálogo da loja ativa. Administradores e operadores têm acesso. */
@StoreAccess()
@Controller('store/products')
export class StoreProductsController {
  constructor(private readonly products: StoreProductsService) {}

  @Get()
  list(@Query() query: ListStoreProductsQueryDto) {
    return this.products.list(query);
  }

  @Post()
  @Audited({
    action: 'product.create',
    entityType: 'Product',
    entityIdFromResult: true,
  })
  create(@Body() dto: CreateProductDto) {
    return this.products.create(dto);
  }

  @Get(':id')
  get(@Param('id', ParseUUIDPipe) id: string) {
    return this.products.get(id);
  }

  @Patch(':id')
  @Audited({ action: 'product.update', entityType: 'Product' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateProductDto,
  ) {
    return this.products.update(id, dto);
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

  /** Cores, acessórios e serviços do configurador da vitrine. */
  @Put(':id/customization')
  @Audited({ action: 'product.customization.update', entityType: 'Product' })
  saveCustomization(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SaveCustomizationDto,
  ) {
    return this.products.saveCustomization(id, dto);
  }

  // ─── Imagens ────────────────────────────────────────────────────────────

  /** URL pré-assinada para o navegador enviar a foto direto ao storage. */
  @Post(':id/images/uploads')
  presignImage(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ProductImageUploadDto,
  ) {
    return this.products.presignImage(id, dto.contentType);
  }

  @Post(':id/images')
  @Audited({ action: 'product.image.add', entityType: 'Product' })
  addImage(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AddProductImageDto,
  ) {
    return this.products.addImage(id, dto);
  }

  @Patch(':id/images/order')
  @Audited({ action: 'product.image.reorder', entityType: 'Product' })
  reorderImages(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReorderImagesDto,
  ) {
    return this.products.reorderImages(id, dto.imageIds);
  }

  @Patch(':id/images/:imageId')
  updateImage(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('imageId', ParseUUIDPipe) imageId: string,
    @Body() dto: UpdateProductImageDto,
  ) {
    return this.products.updateImage(id, imageId, dto);
  }

  @Delete(':id/images/:imageId')
  @Audited({ action: 'product.image.remove', entityType: 'Product' })
  removeImage(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('imageId', ParseUUIDPipe) imageId: string,
  ) {
    return this.products.removeImage(id, imageId);
  }
}

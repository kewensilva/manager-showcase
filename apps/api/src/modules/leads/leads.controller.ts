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
import { ListLeadsQueryDto, UpdateLeadStatusDto } from './dto/lead.dto';
import { LeadsService } from './leads.service';

@StoreAccess()
@Controller('store/leads')
export class LeadsController {
  constructor(private readonly leads: LeadsService) {}

  @Get()
  list(@Query() query: ListLeadsQueryDto) {
    return this.leads.list(query.status);
  }

  @Patch(':id/status')
  @Audited({
    action: 'lead.status.update',
    entityType: 'Lead',
    includeBody: true,
  })
  updateStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateLeadStatusDto,
  ) {
    return this.leads.updateStatus(id, dto.status);
  }
}

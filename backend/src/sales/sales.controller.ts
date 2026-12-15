
import {
  BadRequestException,
  Controller,
  Get,
  Query,
  UseGuards,
} from '@nestjs/common';

import { SalesService } from './sales.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { UserRole } from '../common/enums/user-role.enum';

@Controller('sales')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
export class SalesController {
  constructor(private salesService: SalesService) {}

  @Get('admin')
  getAdminSales(@Query('sellerId') sellerId?: string) {
    if (sellerId === undefined) {
      return this.salesService.getAdminSales();
    }

    const parsedSellerId = Number(sellerId);
    if (!Number.isSafeInteger(parsedSellerId) || parsedSellerId < 1) {
      throw new BadRequestException('Seller ID must be a positive integer');
    }

    return this.salesService.getAdminSales(parsedSellerId);
  }
}

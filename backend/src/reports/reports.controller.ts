import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { UserRole } from '../common/enums/user-role.enum';
import { CreateProductReportDto } from './dto/create-product-report.dto';
import { ReportsService } from './reports.service';

@Controller('reports')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ReportsController {
  constructor(private reportsService: ReportsService) {}

  @Post('orders/:orderId/items/:itemId')
  @Roles(UserRole.CLIENT)
  createProductReport(
    @Req() req: any,
    @Param('orderId', ParseIntPipe) orderId: number,
    @Param('itemId', ParseIntPipe) itemId: number,
    @Body() dto: CreateProductReportDto,
  ) {
    return this.reportsService.createProductReport(
      req.user.userId,
      orderId,
      itemId,
      dto.report,
    );
  }

  @Get()
  @Roles(UserRole.ADMIN)
  getAdminReports() {
    return this.reportsService.getAdminReports();
  }
}

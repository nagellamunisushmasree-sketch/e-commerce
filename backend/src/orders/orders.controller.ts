
import {
  Controller,
  Post,
  Get,
  Patch,
  Param,
  ParseIntPipe,
  Req,
  UseGuards,
  Body,
} from '@nestjs/common';

import { OrdersService } from './orders.service';
import { AcceptOrderDto } from './dto/accept-order.dto';
import { CreateOrderDto } from './dto/create-order.dto';
import { RateOrderItemDto } from './dto/rate-order-item.dto';
import { ReturnOrderItemDto } from './dto/return-order-item.dto';
import { AcceptOrderItemReturnDto } from './dto/accept-order-item-return.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { UserRole } from '../common/enums/user-role.enum';

@Controller('orders')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.CLIENT)
export class OrdersController {
  constructor(private ordersService: OrdersService) {}

  @Post()
  checkout(@Req() req: any, @Body() dto: CreateOrderDto) {
    return this.ordersService.checkout(
      req.user.userId,
      dto.addressId,
      dto.paymentMethod,
      dto.couponCode,
    );
  }

  @Get('my-orders')
  getMyOrders(@Req() req: any) {
    return this.ordersService.getMyOrders(req.user.userId);
  }

  @Get('admin')
  @Roles(UserRole.ADMIN)
  getAdminOrders(@Req() req: any) {
    return this.ordersService.getAdminOrders(req.user.userId);
  }

  @Get('seller')
  @Roles(UserRole.SELLER)
  getSellerOrders(@Req() req: any) {
    return this.ordersService.getSellerOrders(req.user.userId);
  }

  @Patch(':id/accept')
  @Roles(UserRole.ADMIN, UserRole.SELLER)
  acceptOrder(
    @Req() req: any,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: AcceptOrderDto,
  ) {
    return this.ordersService.acceptOrder(
      req.user.userId,
      id,
      dto.deliveryDate,
    );
  }

  @Patch(':id/items/:itemId/rating')
  rateOrderItem(
    @Req() req: any,
    @Param('id', ParseIntPipe) id: number,
    @Param('itemId', ParseIntPipe) itemId: number,
    @Body() dto: RateOrderItemDto,
  ) {
    return this.ordersService.rateOrderItem(
      req.user.userId,
      id,
      itemId,
      dto.rating,
      dto.review,
    );
  }

  @Post(':id/items/:itemId/return')
  requestReturn(
    @Req() req: any,
    @Param('id', ParseIntPipe) id: number,
    @Param('itemId', ParseIntPipe) itemId: number,
    @Body() dto: ReturnOrderItemDto,
  ) {
    return this.ordersService.requestItemReturn(
      req.user.userId,
      id,
      itemId,
      dto.reason,
    );
  }

  @Patch(':id/items/:itemId/return/accept')
  @Roles(UserRole.ADMIN, UserRole.SELLER)
  acceptItemReturn(
    @Req() req: any,
    @Param('id', ParseIntPipe) id: number,
    @Param('itemId', ParseIntPipe) itemId: number,
    @Body() dto: AcceptOrderItemReturnDto,
  ) {
    return this.ordersService.acceptItemReturn(
      req.user.userId,
      id,
      itemId,
      dto.returnDate,
    );
  }

  @Get(':id')
  getOrder(
    @Req() req: any,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.ordersService.getOrderById(req.user.userId, id);
  }
}

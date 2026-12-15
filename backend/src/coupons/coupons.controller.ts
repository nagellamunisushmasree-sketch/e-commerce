
import {
    Controller,
    Get,
    Post,
    Body,
    Param,
    Patch,
    Delete,
    ParseIntPipe,
    UseGuards,
    Req,
} from '@nestjs/common';

import { CouponsService } from './coupons.service';
import { CreateCouponDto } from './dto/create-coupon.dto';
import { UpdateCouponDto } from './dto/update-coupon.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { UserRole } from '../common/enums/user-role.enum';

@Controller('coupons')
@UseGuards(JwtAuthGuard, RolesGuard)
export class CouponsController {
    constructor(private readonly couponsService: CouponsService) {}

    // ADMIN and CLIENT can view coupons
    @Get()
    @Roles(UserRole.ADMIN, UserRole.CLIENT)
    findAll() {
        return this.couponsService.findAll();
    }

    @Get('eligible')
    @Roles(UserRole.CLIENT)
    findEligibleForUser(@Req() req: any) {
        return this.couponsService.findEligibleForUser(req.user.userId);
    }

    // ADMIN and CLIENT can view a coupon
    @Get(':id')
    @Roles(UserRole.ADMIN, UserRole.CLIENT)
    findOne(@Param('id', ParseIntPipe) id: number) {
        return this.couponsService.findOne(id);
    }

    // Only ADMIN can create coupons
    @Post()
    @Roles(UserRole.ADMIN)
    create(@Body() dto: CreateCouponDto) {
        return this.couponsService.create(dto);
    }

    // Only ADMIN can update coupons
    @Patch(':id')
    @Roles(UserRole.ADMIN)
    update(
        @Param('id', ParseIntPipe) id: number,
        @Body() dto: UpdateCouponDto,
    ) {
        return this.couponsService.update(id, dto);
    }

    // Only ADMIN can deactivate coupons
    @Delete(':id')
    @Roles(UserRole.ADMIN)
    remove(@Param('id', ParseIntPipe) id: number) {
        return this.couponsService.remove(id);
    }
}


import {
    Body,
    Controller,
    Get,
    Post,
    Patch,
    Param,
    Req,
    UseGuards,
    BadRequestException,
} from '@nestjs/common';

import { SellersService } from './sellers.service';
import { SellerRegisterDto } from './dto/seller-register.dto';
import { SellerStatus } from '../generated/prisma/browser';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { UserRole } from '../common/enums/user-role.enum';

@Controller('sellers')
export class SellersController {
    constructor(
        private readonly sellersService: SellersService,
    ) {}

    @Get()
    getAllSellers() {
        return this.sellersService.getAllSellers();
    }

    @Get('dashboard')
    @UseGuards(JwtAuthGuard, RolesGuard)
    @Roles(UserRole.SELLER)
    getDashboard(@Req() req: any) {
        return this.sellersService.getSellerDashboard(req.user.userId);
    }

    @Get(':id/products')
    @UseGuards(JwtAuthGuard, RolesGuard)
    @Roles(UserRole.ADMIN)
    getsellerProducts(@Param('id') id: string) {
        const userId =Number(id);
        if(!Number.isInteger(userId) || userId <= 0){
            throw new BadRequestException('Invalid seller id');
        }
        return this.sellersService.getSellerProducts(userId);
    }

    @Get('profile')
    @UseGuards(JwtAuthGuard, RolesGuard)
    @Roles(UserRole.SELLER)
    getMyProfile(@Req() req: any) {
        return this.sellersService.getSellerProfile(req.user.userId);
    }

    @Post('register')
    register(@Body() dto: SellerRegisterDto) {
        return this.sellersService.register(dto);
    }
    @Patch(':id/status')
    updateSellerStatus(
        @Param('id') id: string,
        @Body('status') status: SellerStatus,
    ) {
        return this.sellersService.updateSellerStatus(id, status);
    }
}

import {
    Injectable,
    NotFoundException,
    ConflictException,
} from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service';
import { CreateCouponDto } from './dto/create-coupon.dto';
import { UpdateCouponDto } from './dto/update-coupon.dto';
import { getCouponDiscount } from './coupon-rules';

@Injectable()
export class CouponsService {
    constructor(private readonly prisma: PrismaService) {}
    // Create a new coupon
    async create(createCouponDto: CreateCouponDto) {
        const code = createCouponDto.code.trim().toUpperCase();
        const existingCoupon = await this.prisma.coupon.findUnique({
            where: { code },
        });
        if (existingCoupon) {
            throw new ConflictException('Coupon code already exists');
        }
        return this.prisma.coupon.create({
            data: {
                ...createCouponDto,
                code,
            },
        });
    }
    // Get all coupons
    async findAll() {
        return this.prisma.coupon.findMany({
            orderBy: {
                createdAt: 'desc',
            },
        });
    }

    async findEligibleForUser(userId: number) {
        const [items, coupons, previousOrderCount] = await Promise.all([
            this.prisma.cartItem.findMany({
                where: { userId },
                include: {
                    product: {
                        select: {
                            price: true,
                            category: true,
                        },
                    },
                },
            }),
            this.prisma.coupon.findMany({
                where: { isActive: true },
                orderBy: { createdAt: 'desc' },
            }),
            this.prisma.order.count({ where: { userId } }),
        ]);

        if (items.length === 0 || coupons.length === 0) return [];

        const usageRecords = await this.prisma.couponUsage.findMany({
            where: { couponId: { in: coupons.map((coupon) => coupon.id) } },
            select: { couponId: true, userId: true },
        });
        const cartTotal = items.reduce(
            (total, item) =>
                total + Number(item.product.price) * item.quantity,
            0,
        );
        const now = new Date();

        return coupons.flatMap((coupon) => {
            const couponUsage = usageRecords.filter(
                (usage) => usage.couponId === coupon.id,
            );
            const discount = getCouponDiscount(coupon, {
                items,
                cartTotal,
                hasPreviousOrders: previousOrderCount > 0,
                customerUsageCount: couponUsage.filter(
                    (usage) => usage.userId === userId,
                ).length,
                totalUsageCount: couponUsage.length,
                now,
            });

            return discount ? [{ ...coupon, ...discount }] : [];
        });
    }
    // Get one coupon
    async findOne(id: number) {
        const coupon = await this.prisma.coupon.findUnique({
            where: { id },
        });
        if (!coupon) {
            throw new NotFoundException('Coupon not found');
        }
        return coupon;
    } 
    // Update a coupon
    async update(id: number, updateCouponDto: UpdateCouponDto) {
        await this.findOne(id);
        return this.prisma.coupon.update({
            where: { id },
            data: updateCouponDto,
        });
    }
    // Deactivate a coupon instead of permanently deleting it
    async remove(id: number) {
        await this.findOne(id);
        return this.prisma.coupon.update({
            where: { id },
            data: { isActive: false },
        });
    }
}

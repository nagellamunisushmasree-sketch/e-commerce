
import {
    Injectable,
    ConflictException,
    NotFoundException,
    BadRequestException,
} from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service';
import { SellerRegisterDto } from './dto/seller-register.dto';
import { UserRole, SellerStatus, OrderStatus } from '../generated/prisma/enums';
import * as bcrypt from 'bcrypt';

@Injectable()
export class SellersService {
    constructor(private prisma: PrismaService) {}

    // Register a new seller
    async register(dto: SellerRegisterDto) {
        const email = dto.email.trim().toLowerCase();
        const mobile = dto.mobile.trim();
        const gstNumber = dto.gstNumber.trim().toUpperCase();

        // Check existing email
        const existingUser = await this.prisma.user.findFirst({
            where: {
                OR: [
                    { email },
                    { username: email },
                ],
            },
        });

        if (existingUser) {
            throw new ConflictException('Email already registered');
        }

        // Check existing mobile and GST
        const existingSeller = await this.prisma.sellerProfile.findFirst({
            where: {
                OR: [
                    { mobile },
                    { gstNumber },
                ],
            },
        });

        if (existingSeller) {
            throw new ConflictException(
                'Mobile number or GST number already registered',
            );
        }

        // Hash password
        const hashedPassword = await bcrypt.hash(dto.password, 10);

        // Create user and seller profile together
        const seller = await this.prisma.$transaction(async (tx) => {
            const user = await tx.user.create({
                data: {
                    username: email,
                    email,
                    password: hashedPassword,
                    role: UserRole.SELLER,
                },
            });

            const profile = await tx.sellerProfile.create({
                data: {
                    userId: user.id,
                    fullName: dto.fullName.trim(),
                    mobile,
                    gstNumber,
                    address: dto.address?.trim() || null,
                    status: SellerStatus.PENDING,
                },
            });

            return {
                id: user.id,
                fullName: profile.fullName,
                email: user.email,
                mobile: profile.mobile,
                gstNumber: profile.gstNumber,
                address: profile.address,
                status: profile.status,
                createdAt: profile.createdAt,
            };
        });

        return {
            message:
                'Seller registration submitted successfully. Waiting for Super Admin approval.',
            seller,
        };
    }
    async getSellerProducts(userId: number){
        const seller = await this.prisma.sellerProfile.findUnique({
            where: { userId },
        });
        if(!seller) {
            throw new NotFoundException('Seller not Found');
        }
        const products = await this.prisma.product.findMany({
            where: {
                adminId:userId,
                isActive: true,
            },
            include: {
                orderItems: {
                    where: {
                        status: {
                            not: 'CANCELLED',
                        },
                    },
                    select: {
                        quantity: true,
                    },
                },
            },
            orderBy: {
                createdAt: 'desc',
            },
        });
        return products.map((product) => {
            const totalSold = product.orderItems.reduce(
                (total, item) => total + item.quantity,0,
            );
            const { orderItems, ...productDetails } = product;
            return {
                ...productDetails,
                price: Number(product.price),
                totalSold,
            };
        });
    }

    async getSellerDashboard(userId: number) {
        const [totalProducts, orders] = await Promise.all([
            this.prisma.product.count({
                where: { adminId: userId, isActive: true },
            }),
            this.prisma.order.findMany({
                where: {
                    items: { some: { adminId: userId } },
                },
                select: {
                    items: {
                        where: { adminId: userId },
                        select: {
                            status: true,
                            unitPrice: true,
                            quantity: true,
                        },
                    },
                },
            }),
        ]);

        return {
            totalProducts,
            totalOrders: orders.length,
            totalSales: orders.reduce(
                (total, order) =>
                    total +
                    order.items.reduce(
                        (orderTotal, item) =>
                            orderTotal + Number(item.unitPrice) * item.quantity,
                        0,
                    ),
                0,
            ),
            pendingOrders: orders.filter((order) =>
                order.items.some((item) => item.status === OrderStatus.PENDING),
            ).length,
        };
    }

    // Get all registered sellers
    async getAllSellers() {
        const sellers = await this.prisma.sellerProfile.findMany({
            include: {
                user: {
                    select: {
                        email: true,
                    },
                },
            },
            orderBy: {
                createdAt: 'desc',
            },
        });

        return sellers.map((seller) => ({
            id: seller.userId,
            fullName: seller.fullName,
            email: seller.user.email,
            mobile: seller.mobile,
            gstNumber: seller.gstNumber,
            address: seller.address,
            status: seller.status,
            createdAt: seller.createdAt,
        }));
    }

    async getSellerProfile(userId: number) {
        const profile = await this.prisma.sellerProfile.findUnique({
            where: { userId },
            include: {
                user: {
                    select: { username: true, email: true },
                },
            },
        });

        if (!profile) {
            throw new NotFoundException('Seller profile not found');
        }

        return {
            id: profile.userId,
            fullName: profile.fullName,
            email: profile.user.email,
            mobile: profile.mobile,
            address: profile.address,
            status: profile.status,
        };
    }

    // Approve or reject a seller
    async updateSellerStatus(id: string, status: SellerStatus) {

        // Allow only APPROVED or REJECTED
        if (!['APPROVED', 'REJECTED', 'BLOCKED'].includes(status)) {
            throw new BadRequestException(
                'Status must be APPROVED, REJECTED or BLOCKED',
            );
        }

        const userId = Number(id);
        if (!Number.isInteger(userId) || userId <= 0) {
            throw new BadRequestException('Invalid seller id');
        }

        // Check whether seller exists
        const existingSeller = await this.prisma.sellerProfile.findUnique({
            where: {
                userId,
            },
            include: {
                user: {
                    select: {
                        email: true,
                    },
                },
            },
        });

        if (!existingSeller) {
            throw new NotFoundException('Seller not found');
        }

        // Update seller status
        const updatedSeller = await this.prisma.sellerProfile.update({
            where: {
                userId,
            },
            data: {
                status,
            },
            include: {
                user: {
                    select: {
                        email: true,
                    },
                },
            },
        });

        return {
            message: `Seller ${status.toLowerCase()} successfully`,
            seller: {
                id: updatedSeller.userId,
                fullName: updatedSeller.fullName,
                email: existingSeller.user.email,
                mobile: updatedSeller.mobile,
                gstNumber: updatedSeller.gstNumber,
                address: updatedSeller.address,
                status: updatedSeller.status,
                createdAt: updatedSeller.createdAt,
            },
        };
    }
}

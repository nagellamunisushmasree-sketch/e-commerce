
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class SalesService {
  constructor(private prisma: PrismaService) {}

  async getAdminSales(sellerId?: number) {
    const productOwnerFilter =
      sellerId === undefined ? {} : { adminId: sellerId };
    const [items, products, ownerProducts] = await Promise.all([
      this.prisma.orderItem.findMany({
        where: {
          // Items whose return the admin accepted are not counted as sales.
          returnAcceptedAt: null,
          ...(sellerId === undefined
            ? {}
            : { product: { is: { adminId: sellerId } } }),
          order: {
            // Only accepted orders count as sales (not pending or cancelled).
            status: { in: ['PROCESSING', 'SHIPPED', 'DELIVERED'] },
          },
        },
        include: {
          product: {
            include: {
              admin: {
                select: {
                  username: true,
                  role: true,
                  sellerProfile: { select: { fullName: true } },
                },
              },
            },
          },
          order: {
            select: {
              id: true,
              userId: true,
              status: true,
              createdAt: true,
              user: {
                select: {
                  username: true,
                },
              },
            },
          },
        },
        orderBy: {
          order: { createdAt: 'desc' },
        },
      }),
      this.prisma.product.findMany({
        where: { isActive: true, ...productOwnerFilter },
        include: {
          admin: {
            select: {
              username: true,
              role: true,
              sellerProfile: { select: { fullName: true } },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.product.findMany({
        where: { isActive: true },
        select: {
          adminId: true,
          admin: {
            select: {
              username: true,
              sellerProfile: { select: { fullName: true } },
            },
          },
        },
      }),
    ]);

    const totalSales = items.reduce(
      (sum, item) =>
        sum + Number(item.unitPrice) * item.quantity,
      0,
    );

    return {
      totalOrders: new Set(items.map((item) => item.orderId)).size,
      totalProductsSold: items.reduce(
        (sum, item) => sum + item.quantity,
        0,
      ),
      totalSales,
      sales: items,
      products,
      owners: Array.from(
        new Map(
          ownerProducts.map((product) => [
            product.adminId,
            {
              id: product.adminId,
              name:
                product.admin.sellerProfile?.fullName ||
                product.admin.username,
            },
          ]),
        ).values(),
      ),
    };
  }
}

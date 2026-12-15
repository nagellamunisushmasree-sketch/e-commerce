
import {
  Injectable,
  BadRequestException,
  ConflictException,
  Logger,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service';
import { RealtimeGateway } from '../realtime/realtime.gateway';
import {
  OrderStatus,
  PaymentMethod,
  SellerStatus,
  UserRole,
} from '../generated/prisma/enums';
import { getCouponDiscount } from '../coupons/coupon-rules';

// Returns are available from delivery until two days after delivery.
const RETURN_WINDOW_DAYS = 2;

function getOrderStatusFromItems(items: { status: OrderStatus }[]) {
  if (items.every((item) => item.status === OrderStatus.DELIVERED)) {
    return OrderStatus.DELIVERED;
  }
  if (items.some((item) => item.status === OrderStatus.PENDING)) {
    return OrderStatus.PENDING;
  }
  if (items.some((item) => item.status === OrderStatus.PROCESSING)) {
    return OrderStatus.PROCESSING;
  }
  if (items.some((item) => item.status === OrderStatus.SHIPPED)) {
    return OrderStatus.SHIPPED;
  }
  return OrderStatus.CANCELLED;
}

function getReturnOpenDate(deliveryDate: Date | null): Date | null {
  return deliveryDate ? new Date(deliveryDate) : null;
}

function getReturnCloseDate(deliveryDate: Date | null): Date | null {
  if (!deliveryDate) return null;

  const closesAt = new Date(deliveryDate);
  closesAt.setUTCDate(closesAt.getUTCDate() + RETURN_WINDOW_DAYS);
  return closesAt;
}

@Injectable()
export class OrdersService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(OrdersService.name);
  private deliveryStatusTimer: NodeJS.Timeout | undefined;

  constructor(
    private prisma: PrismaService,
    private realtime: RealtimeGateway,
  ) {}

  onModuleInit() {
    this.deliveryStatusTimer = setInterval(() => {
      this.markOrdersDeliveredIfDue({}).catch((error: unknown) => {
        this.logger.error(
          'Unable to update orders due for delivery',
          error instanceof Error ? error.stack : String(error),
        );
      });
    }, 60_000);
  }

  onModuleDestroy() {
    if (this.deliveryStatusTimer) {
      clearInterval(this.deliveryStatusTimer);
    }
  }

  async checkout(
    userId: number,
    addressId: number,
    paymentMethod: PaymentMethod = PaymentMethod.COD,
    couponCode?: string,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const address = await tx.address.findFirst({
        where: { id: addressId, userId },
      });

      if (!address) {
        throw new NotFoundException('Delivery address not found');
      }

      const cartItems = await tx.cartItem.findMany({
        where: { userId },
        include: {
          product: {
            include: {
              admin: {
                select: {
                  role: true,
                  sellerProfile: { select: { status: true } },
                },
              },
            },
          },
        },
      });

      if (cartItems.length === 0) {
        throw new BadRequestException('Your cart is empty');
      }

      let total = 0;

      const orderItems = cartItems.map((item) => {
        if (
          !item.product.isActive ||
          item.product.admin.role !== UserRole.SELLER ||
          item.product.admin.sellerProfile?.status !== SellerStatus.APPROVED
        ) {
          throw new BadRequestException(
            `${item.product.name} is no longer available`,
          );
        }

        if (item.quantity > item.product.quantity) {
          throw new BadRequestException(
            `Insufficient stock for ${item.product.name}`,
          );
        }

        const price = Number(item.product.price);

        total += price * item.quantity;

        return {
          productId: item.productId,
          adminId: item.product.adminId,
          quantity: item.quantity,
          unitPrice: price,
        };
      });

      let appliedCoupon: { id: number } | null = null;
      let discountAmount = 0;
      const normalizedCouponCode = couponCode?.trim().toUpperCase();

      if (normalizedCouponCode) {
        const coupon = await tx.coupon.findUnique({
          where: { code: normalizedCouponCode },
        });

        if (!coupon) {
          throw new BadRequestException(
            'This coupon is not eligible for your order',
          );
        }

        const [previousOrderCount, usageRecords] = await Promise.all([
          tx.order.count({ where: { userId } }),
          tx.couponUsage.findMany({
            where: { couponId: coupon.id },
            select: { userId: true },
          }),
        ]);
        const couponDiscount = getCouponDiscount(coupon, {
          items: cartItems,
          cartTotal: total,
          hasPreviousOrders: previousOrderCount > 0,
          customerUsageCount: usageRecords.filter(
            (usage) => usage.userId === userId,
          ).length,
          totalUsageCount: usageRecords.length,
          now: new Date(),
        });

        if (!couponDiscount) {
          throw new BadRequestException(
            'This coupon is no longer eligible for your order',
          );
        }

        appliedCoupon = coupon;
        discountAmount = couponDiscount.discountAmount;
      }

      const order = await tx.order.create({
        data: {
          userId,
          totalAmount: Math.max(0, total - discountAmount),
          discountAmount,
          paymentMethod,
          deliveryName: address.recipientName,
          deliveryPhone: address.phone,
          deliveryStreetAddress: address.streetAddress,
          deliveryCity: address.city,
          deliveryState: address.state,
          deliveryPostalCode: address.postalCode,
          items: {
            create: orderItems,
          },
        },
        include: { items: true },
      });

      if (appliedCoupon) {
        await tx.couponUsage.create({
          data: {
            couponId: appliedCoupon.id,
            userId,
            orderId: order.id,
            discountAmount,
          },
        });
      }

      for (const item of cartItems) {
        const updated = await tx.product.updateMany({
          where: {
            id: item.productId,
            isActive: true,
            quantity: { gte: item.quantity },
          },
          data: {
            quantity: { decrement: item.quantity },
          },
        });

        if (updated.count !== 1) {
          throw new BadRequestException(
            'Stock changed during checkout. Please try again.',
          );
        }
      }

      await tx.cartItem.deleteMany({
        where: { userId },
      });

      return {
        message: 'Order placed successfully',
        order,
      };
    });
  }

  async getMyOrders(userId: number) {
    await this.markOrdersDeliveredIfDue({ userId });

    return this.prisma.order.findMany({
      where: { userId },
      include: {
        items: {
          include: { product: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getAdminOrders(adminId: number) {
    await this.markOrdersDeliveredIfDue({});

    const orders = await this.prisma.order.findMany({
      include: {
        user: { select: { username: true } },
        items: {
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
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return orders.map((order) => ({
      ...order,
      items: order.items.map((item) => ({
        ...item,
        isAdminOwned: item.adminId === adminId,
      })),
    }));
  }

  async getSellerOrders(sellerId: number) {
    await this.markOrdersDeliveredIfDue({ adminId: sellerId });

    const orders = await this.prisma.order.findMany({
      where: {
        items: { some: { adminId: sellerId } },
      },
      include: {
        user: { select: { username: true } },
        items: {
          where: { adminId: sellerId },
          include: { product: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return orders.map((order) => ({
      ...order,
      totalAmount: order.items.reduce(
        (total, item) => total + Number(item.unitPrice) * item.quantity,
        0,
      ),
    }));
  }

  async acceptOrder(
    ownerId: number,
    orderId: number,
    deliveryDate: string,
  ) {
    const parsedDeliveryDate = new Date(`${deliveryDate}T00:00:00.000Z`);
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);

    if (
      Number.isNaN(parsedDeliveryDate.getTime()) ||
      parsedDeliveryDate < today
    ) {
      throw new BadRequestException('Delivery date must be today or later');
    }

    const acceptedAt = new Date();
    const acceptedOrder = await this.prisma.$transaction(async (tx) => {
      const order = await tx.order.findUnique({
        where: { id: orderId },
        select: { id: true, status: true, userId: true, acceptedAt: true },
      });

      if (!order) {
        throw new NotFoundException('Order not found');
      }

      if (order.status === OrderStatus.CANCELLED) {
        throw new ConflictException('Cancelled orders cannot be accepted');
      }

      const updatedItems = await tx.orderItem.updateMany({
        where: {
          orderId,
          adminId: ownerId,
          status: OrderStatus.PENDING,
        },
        data: {
          status: OrderStatus.PROCESSING,
          acceptedAt,
          deliveryDate: parsedDeliveryDate,
        },
      });

      if (updatedItems.count === 0) {
        const ownerItems = await tx.orderItem.count({
          where: { orderId, adminId: ownerId },
        });
        if (ownerItems === 0) {
          throw new NotFoundException('Order not found');
        }
        throw new ConflictException('No pending products to accept');
      }

      const items = await tx.orderItem.findMany({
        where: { orderId },
        select: { status: true, deliveryDate: true },
      });
      const allAccepted = items.every(
        (item) => item.status !== OrderStatus.PENDING,
      );
      const status = getOrderStatusFromItems(items);
      const latestDeliveryDate = items.reduce<Date | null>(
        (latest, item) =>
          item.deliveryDate &&
          (!latest || item.deliveryDate > latest)
            ? item.deliveryDate
            : latest,
        null,
      );

      return {
        userId: order.userId,
        order: await tx.order.update({
          where: { id: orderId },
          data: {
            status,
            acceptedAt: allAccepted ? order.acceptedAt || acceptedAt : null,
            deliveryDate: allAccepted ? latestDeliveryDate : null,
          },
          include: { items: true },
        }),
      };
    });

    this.realtime.notifyUser(acceptedOrder.userId, 'orders:updated');

    return {
      message: 'Your products in this order were accepted',
      order: acceptedOrder.order,
    };
  }

  async getOrderById(userId: number, id: number) {
    await this.markOrdersDeliveredIfDue({ userId });

    return this.prisma.order.findFirst({
      where: { id, userId },
      include: {
        items: {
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
          },
        },
      },
    });
  }

  async requestItemReturn(
    userId: number,
    orderId: number,
    orderItemId: number,
    reason: string,
  ) {
    await this.markOrdersDeliveredIfDue({ userId });

    const orderItem = await this.prisma.orderItem.findFirst({
      where: {
        id: orderItemId,
        orderId,
        order: { is: { userId } },
      },
      select: {
        id: true,
        status: true,
        returnRequestedAt: true,
        deliveryDate: true,
      },
    });

    if (!orderItem) {
      throw new NotFoundException('Order item not found');
    }

    if (orderItem.status !== OrderStatus.DELIVERED) {
      throw new ConflictException(
        'You can return this product after delivery',
      );
    }

    const returnOpensAt = getReturnOpenDate(orderItem.deliveryDate);
    const returnClosesAt = getReturnCloseDate(orderItem.deliveryDate);
    if (!returnOpensAt || !returnClosesAt) {
      throw new ConflictException('Return period is unavailable for this product');
    }

    const now = new Date();
    if (now < returnOpensAt) {
      throw new ConflictException(
        `Returns open on ${returnOpensAt.toISOString().slice(0, 10)}`,
      );
    }

    if (now >= returnClosesAt) {
      throw new ConflictException(
        `The return period ended on ${returnClosesAt.toISOString().slice(0, 10)}`,
      );
    }

    if (orderItem.returnRequestedAt) {
      throw new ConflictException('A return has already been requested for this product');
    }

    const trimmedReason = reason.trim();
    if (!trimmedReason) {
      throw new BadRequestException('Return reason cannot be empty');
    }

    const result = await this.prisma.orderItem.updateMany({
      where: { id: orderItemId, returnRequestedAt: null },
      data: { returnReason: trimmedReason, returnRequestedAt: new Date() },
    });

    if (result.count !== 1) {
      throw new ConflictException('A return has already been requested for this product');
    }

    return this.prisma.orderItem.findUnique({
      where: { id: orderItemId },
      select: { id: true, returnReason: true, returnRequestedAt: true },
    });
  }

  async acceptItemReturn(
    ownerId: number,
    orderId: number,
    orderItemId: number,
    returnDate: string,
  ) {
    const parsedReturnDate = new Date(`${returnDate}T00:00:00.000Z`);
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);

    if (Number.isNaN(parsedReturnDate.getTime()) || parsedReturnDate < today) {
      throw new BadRequestException('Return date must be today or later');
    }

    const orderItem = await this.prisma.orderItem.findFirst({
      where: { id: orderItemId, orderId, adminId: ownerId },
      select: {
        id: true,
        adminId: true,
        returnRequestedAt: true,
        returnAcceptedAt: true,
        order: { select: { userId: true } },
      },
    });

    if (!orderItem) {
      throw new NotFoundException('Order item not found');
    }

    if (!orderItem.returnRequestedAt) {
      throw new ConflictException('No return request exists for this product');
    }

    if (orderItem.returnAcceptedAt) {
      throw new ConflictException('This return has already been accepted');
    }

    const result = await this.prisma.orderItem.updateMany({
      where: {
        id: orderItemId,
        orderId,
        adminId: ownerId,
        returnAcceptedAt: null,
      },
      data: { returnAcceptedAt: new Date(), returnDate: parsedReturnDate },
    });

    if (result.count !== 1) {
      throw new ConflictException('This return has already been accepted');
    }

    this.realtime.notifyUser(orderItem.order.userId, 'orders:updated');

    return this.prisma.orderItem.findUnique({
      where: { id: orderItemId },
      select: {
        id: true,
        returnReason: true,
        returnRequestedAt: true,
        returnAcceptedAt: true,
        returnDate: true,
      },
    });
  }

  private async markOrdersDeliveredIfDue({
    userId,
    adminId,
  }: {
    userId?: number;
    adminId?: number;
  }) {
    const tomorrow = new Date();
    tomorrow.setHours(0, 0, 0, 0);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const dueWhere = {
      status: { in: [OrderStatus.PROCESSING, OrderStatus.SHIPPED] },
      deliveryDate: { lt: tomorrow },
      ...(userId !== undefined ? { order: { is: { userId } } } : {}),
      ...(adminId !== undefined ? { adminId } : {}),
    };

    const due = await this.prisma.orderItem.findMany({
      where: dueWhere,
      select: {
        id: true,
        orderId: true,
        order: { select: { userId: true } },
      },
    });

    if (due.length === 0) return;

    await this.prisma.orderItem.updateMany({
      where: { id: { in: due.map((item) => item.id) } },
      data: { status: OrderStatus.DELIVERED },
    });

    const orderIds = [...new Set(due.map((item) => item.orderId))];
    for (const orderId of orderIds) {
      const items = await this.prisma.orderItem.findMany({
        where: { orderId },
        select: { status: true, deliveryDate: true },
      });
      const allAccepted = items.every(
        (item) => item.status !== OrderStatus.PENDING,
      );
      const latestDeliveryDate = items.reduce<Date | null>(
        (latest, item) =>
          item.deliveryDate &&
          (!latest || item.deliveryDate > latest)
            ? item.deliveryDate
            : latest,
        null,
      );

      await this.prisma.order.update({
        where: { id: orderId },
        data: {
          status: getOrderStatusFromItems(items),
          ...(allAccepted ? { deliveryDate: latestDeliveryDate } : {}),
        },
      });
    }

    for (const customerId of new Set(
      due.map((item) => item.order.userId),
    )) {
      this.realtime.notifyUser(customerId, 'orders:updated');
    }
  }

  async rateOrderItem(
    userId: number,
    orderId: number,
    orderItemId: number,
    rating: number,
    review: string,
  ) {
    await this.markOrdersDeliveredIfDue({ userId });

    const orderItem = await this.prisma.orderItem.findFirst({
      where: {
        id: orderItemId,
        orderId,
        order: { is: { userId } },
      },
      select: { id: true, status: true },
    });

    if (!orderItem) {
      throw new NotFoundException('Order item not found');
    }

    if (orderItem.status !== OrderStatus.DELIVERED) {
      throw new ConflictException('You can rate this product after delivery');
    }

    const trimmedReview = review.trim();
    if (!trimmedReview) {
      throw new BadRequestException('Review cannot be empty');
    }

    return this.prisma.orderItem.update({
      where: { id: orderItemId },
      data: { rating, review: trimmedReview },
      select: { id: true, rating: true, review: true },
    });
  }
}

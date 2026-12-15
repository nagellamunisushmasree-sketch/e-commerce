import { vi } from 'vitest';
import {
  CouponApplicableTo,
  CouponDiscountType,
  PaymentMethod,
} from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { RealtimeGateway } from '../realtime/realtime.gateway.js';
import { OrdersService } from './orders.service.js';

const makeService = (prisma: object, notifyUser = vi.fn()) => ({
  service: new OrdersService(
    prisma as unknown as PrismaService,
    { notifyUser } as unknown as RealtimeGateway,
  ),
  notifyUser,
});

describe('OrdersService seller orders', () => {
  it('returns only seller-owned items and totals those items', async () => {
    const sellerOrder = {
      id: 12,
      totalAmount: 1000,
      items: [
        { unitPrice: 125, quantity: 2 },
        { unitPrice: 250, quantity: 1 },
      ],
    };
    const prisma = {
      orderItem: { findMany: vi.fn().mockResolvedValue([]) },
      order: { findMany: vi.fn().mockResolvedValue([sellerOrder]) },
    };
    const { service } = makeService(prisma);

    const orders = await service.getSellerOrders(23);

    expect(prisma.order.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { items: { some: { adminId: 23 } } },
      }),
    );
    expect(orders[0].totalAmount).toBe(500);
  });
});

describe('OrdersService admin orders', () => {
  it('marks admin-owned products while retaining seller products for inspection', async () => {
    const prisma = {
      orderItem: { findMany: vi.fn().mockResolvedValue([]) },
      order: {
        findMany: vi.fn().mockResolvedValue([
          {
            id: 12,
            items: [
              { id: 1, adminId: 7 },
              { id: 2, adminId: 23 },
            ],
          },
        ]),
      },
    };
    const { service } = makeService(prisma);

    const orders = await service.getAdminOrders(7);

    expect(orders[0].items.map((item) => item.isAdminOwned)).toEqual([
      true,
      false,
    ]);
  });
});

describe('OrdersService per-owner acceptance', () => {
  it("accepts only the current owner's pending items in a mixed-owner order", async () => {
    const tx = {
      order: {
        findUnique: vi.fn().mockResolvedValue({
          id: 12,
          status: 'PENDING',
          userId: 31,
          acceptedAt: null,
        }),
        update: vi.fn().mockResolvedValue({ id: 12, status: 'PENDING' }),
      },
      orderItem: {
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
        count: vi.fn(),
        findMany: vi.fn().mockResolvedValue([
          { status: 'PROCESSING', deliveryDate: new Date('2099-01-01') },
          { status: 'PENDING', deliveryDate: null },
        ]),
      },
    };
    const prisma = {
      $transaction: vi.fn((callback) => callback(tx)),
    };
    const { service, notifyUser } = makeService(prisma);

    await service.acceptOrder(23, 12, '2099-01-01');

    expect(tx.orderItem.updateMany).toHaveBeenCalledWith({
      where: { orderId: 12, adminId: 23, status: 'PENDING' },
      data: expect.objectContaining({
        status: 'PROCESSING',
        deliveryDate: new Date('2099-01-01T00:00:00.000Z'),
      }),
    });
    expect(tx.order.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 12 },
        data: expect.objectContaining({
          status: 'PENDING',
          acceptedAt: null,
          deliveryDate: null,
        }),
      }),
    );
    expect(notifyUser).toHaveBeenCalledWith(31, 'orders:updated');
  });
});

describe('OrdersService checkout coupons', () => {
  it('revalidates and persists the coupon discount with the order', async () => {
    const coupon = {
      id: 9,
      isActive: true,
      startDate: null,
      endDate: null,
      discountType: CouponDiscountType.PRECENTAGE,
      discountValue: 10,
      minimumOrderAmount: 1000,
      applicableTo: CouponApplicableTo.ALL,
      applicableCategory: null,
      usageLimitPerCustomer: 1,
      totalUsageLimit: null,
      weekendsOnly: false,
    };
    const order = {
      id: 50,
      totalAmount: 900,
      discountAmount: 100,
      items: [],
    };
    const tx = {
      address: {
        findFirst: vi.fn().mockResolvedValue({
          recipientName: 'Customer',
          phone: '1234567890',
          streetAddress: 'Main Road',
          city: 'Mellore',
          state: 'Andhra Pradesh',
          postalCode: '524002',
        }),
      },
      cartItem: {
        findMany: vi.fn().mockResolvedValue([
          {
            productId: 3,
            quantity: 1,
            product: {
              name: 'Laptop',
              price: 1000,
              quantity: 5,
              isActive: true,
              category: 'Electronics',
              adminId: 8,
              admin: {
                role: 'SELLER',
                sellerProfile: { status: 'APPROVED' },
              },
            },
          },
        ]),
        deleteMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
      coupon: {
        findUnique: vi.fn().mockResolvedValue(coupon),
      },
      couponUsage: {
        findMany: vi.fn().mockResolvedValue([]),
        create: vi.fn().mockResolvedValue({ id: 1 }),
      },
      order: {
        count: vi.fn().mockResolvedValue(0),
        create: vi.fn().mockResolvedValue(order),
      },
      product: {
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
    };
    const prisma = {
      $transaction: vi.fn((callback) => callback(tx)),
    };
    const { service } = makeService(prisma);

    await service.checkout(42, 7, PaymentMethod.COD, 'shop20');

    expect(tx.order.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          totalAmount: 900,
          discountAmount: 100,
        }),
      }),
    );
    expect(tx.couponUsage.create).toHaveBeenCalledWith({
      data: {
        couponId: 9,
        userId: 42,
        orderId: 50,
        discountAmount: 100,
      },
    });
  });
});

describe('OrdersService item returns', () => {
  const dateFromNow = (days: number) =>
    new Date(Date.now() + days * 24 * 60 * 60 * 1000);

  it('does not allow a return before the product is delivered', async () => {
    const prisma = {
      orderItem: {
        findMany: vi.fn().mockResolvedValue([]),
        findFirst: vi.fn().mockResolvedValue({
          id: 8,
          status: 'PROCESSING',
          returnRequestedAt: null,
          acceptedAt: dateFromNow(-1),
          deliveryDate: dateFromNow(1),
        }),
        updateMany: vi.fn(),
      },
    };
    const { service } = makeService(prisma);

    await expect(
      service.requestItemReturn(31, 12, 8, 'Changed my mind'),
    ).rejects.toThrow('You can return this product after delivery');
    expect(prisma.orderItem.updateMany).not.toHaveBeenCalled();
  });

  it('does not allow a return after two days have passed since delivery', async () => {
    const prisma = {
      orderItem: {
        findMany: vi.fn().mockResolvedValue([]),
        findFirst: vi.fn().mockResolvedValue({
          id: 8,
          status: 'DELIVERED',
          returnRequestedAt: null,
          acceptedAt: dateFromNow(-10),
          deliveryDate: dateFromNow(-3),
        }),
        updateMany: vi.fn(),
      },
    };
    const { service } = makeService(prisma);

    await expect(
      service.requestItemReturn(31, 12, 8, 'Changed my mind'),
    ).rejects.toThrow('The return period ended on');
    expect(prisma.orderItem.updateMany).not.toHaveBeenCalled();
  });

  it('allows a return during the two days after delivery', async () => {
    const prisma = {
      orderItem: {
        findMany: vi.fn().mockResolvedValue([]),
        findFirst: vi.fn().mockResolvedValue({
          id: 8,
          status: 'DELIVERED',
          returnRequestedAt: null,
          acceptedAt: dateFromNow(-3),
          deliveryDate: dateFromNow(-1),
        }),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
        findUnique: vi.fn().mockResolvedValue({
          id: 8,
          returnReason: 'Changed my mind',
          returnRequestedAt: new Date(),
        }),
      },
    };
    const { service } = makeService(prisma);

    await service.requestItemReturn(31, 12, 8, 'Changed my mind');

    expect(prisma.orderItem.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ returnReason: 'Changed my mind' }),
      }),
    );
  });
});

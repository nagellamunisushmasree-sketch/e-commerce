import { vi } from 'vitest';
import { PrismaService } from '../prisma/prisma.service.js';
import { SalesService } from './sales.service.js';

describe('SalesService admin sales', () => {
  it('includes sales for all owners and returns product owner details', async () => {
    const prisma = {
      product: {
        findMany: vi
          .fn()
          .mockResolvedValueOnce([
            { id: 12, name: 'Sold product', quantity: 3 },
            { id: 13, name: 'Unsold product', quantity: 8 },
          ])
          .mockResolvedValueOnce([]),
      },
      orderItem: {
        findMany: vi.fn().mockResolvedValue([
          {
            orderId: 12,
            productId: 12,
            quantity: 2,
            unitPrice: 15,
          },
        ]),
      },
    };
    const service = new SalesService(prisma as unknown as PrismaService);

    const result = await service.getAdminSales();

    expect(prisma.orderItem.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.not.objectContaining({ adminId: expect.anything() }),
        include: expect.objectContaining({
          product: {
            include: {
              admin: {
                select: expect.objectContaining({
                  username: true,
                  sellerProfile: { select: { fullName: true } },
                }),
              },
            },
          },
        }),
      }),
    );
    expect(prisma.product.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { isActive: true } }),
    );
    expect(result.totalProductsSold).toBe(2);
    expect(result.products).toHaveLength(2);
  });

  it('filters both active products and sale items by the selected seller', async () => {
    const prisma = {
      product: { findMany: vi.fn().mockResolvedValue([]) },
      orderItem: { findMany: vi.fn().mockResolvedValue([]) },
    };
    const service = new SalesService(prisma as unknown as PrismaService);

    await service.getAdminSales(23);

    expect(prisma.orderItem.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          product: { is: { adminId: 23 } },
        }),
      }),
    );
    expect(prisma.product.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { isActive: true, adminId: 23 },
      }),
    );
  });
});

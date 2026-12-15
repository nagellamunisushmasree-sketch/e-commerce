import { ForbiddenException } from '@nestjs/common';
import { vi } from 'vitest';
import { PrismaService } from '../prisma/prisma.service.js';
import { ProductsService } from './products.service.js';

describe('ProductsService ownership', () => {
  const createPrismaMock = () => ({
    product: {
      count: vi.fn(),
      create: vi.fn(),
      findMany: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
    },
    $transaction: vi.fn(),
  });

  it('limits seller product lists to products owned by that seller', async () => {
    const prisma = createPrismaMock();
    prisma.product.findMany.mockResolvedValue([]);
    prisma.product.count.mockResolvedValue(0);
    const service = new ProductsService(
      prisma as unknown as PrismaService,
    );

    await service.getManagedProducts(23, false, 1, 20);

    expect(prisma.product.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { isActive: true, adminId: 23 },
      }),
    );
    expect(prisma.product.count).toHaveBeenCalledWith({
      where: { isActive: true, adminId: 23 },
    });
  });

  it('returns products from all owners for admin inspection', async () => {
    const prisma = createPrismaMock();
    prisma.product.findMany.mockResolvedValue([]);
    prisma.product.count.mockResolvedValue(0);
    const service = new ProductsService(
      prisma as unknown as PrismaService,
    );

    await service.getManagedProducts(1, true, 1, 20);

    expect(prisma.product.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { isActive: true } }),
    );
    expect(prisma.product.count).toHaveBeenCalledWith({
      where: { isActive: true },
    });
  });

  it('limits client product listings to products from approved sellers', async () => {
    const prisma = createPrismaMock();
    prisma.product.findMany.mockResolvedValue([]);
    const service = new ProductsService(
      prisma as unknown as PrismaService,
    );

    await service.getAllProducts();

    expect(prisma.product.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          admin: {
            is: {
              role: 'SELLER',
              sellerProfile: { is: { status: 'APPROVED' } },
            },
          },
        }),
      }),
    );
  });

  it('assigns a new product to the authenticated owner', async () => {
    const prisma = createPrismaMock();
    prisma.product.create.mockResolvedValue({ id: 8 });
    const service = new ProductsService(
      prisma as unknown as PrismaService,
    );

    await service.createProduct(23, {
      name: 'Owner product',
      category: 'Test',
      price: 12,
      quantity: 3,
    });

    expect(prisma.product.create).toHaveBeenCalledWith({
      data: {
        name: 'Owner product',
        category: 'Test',
        price: 12,
        quantity: 3,
        adminId: 23,
      },
    });
  });

  it("rejects attempts to update another owner's product", async () => {
    const prisma = createPrismaMock();
    prisma.product.findUnique.mockResolvedValue({
      id: 8,
      isActive: true,
      adminId: 99,
    });
    const service = new ProductsService(
      prisma as unknown as PrismaService,
    );

    await expect(
      service.updateProduct(8, 23, { name: 'Changed' }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.product.update).not.toHaveBeenCalled();
  });

  it("rejects attempts to delete another owner's product", async () => {
    const prisma = createPrismaMock();
    prisma.product.findUnique.mockResolvedValue({
      id: 8,
      isActive: true,
      adminId: 99,
    });
    const service = new ProductsService(
      prisma as unknown as PrismaService,
    );

    await expect(service.deleteProduct(8, 23)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});

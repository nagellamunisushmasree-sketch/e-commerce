import { vi } from 'vitest';
import { OrderStatus } from '../generated/prisma/enums';
import { PrismaService } from '../prisma/prisma.service.js';
import { ReportsService } from './reports.service.js';

const makeService = (orderItem: object, productReport: object) =>
  new ReportsService(
    { orderItem, productReport } as unknown as PrismaService,
  );

describe('ReportsService', () => {
  it("creates a report for the customer's delivered order item", async () => {
    const create = vi.fn().mockResolvedValue({ id: 2 });
    const service = makeService(
      {
        findFirst: vi.fn().mockResolvedValue({
          id: 7,
          status: OrderStatus.DELIVERED,
        }),
      },
      { create },
    );

    await service.createProductReport(4, 5, 7, '  Damaged product  ');

    expect(create).toHaveBeenCalledWith({
      data: { userId: 4, orderItemId: 7, report: 'Damaged product' },
    });
  });

  it("rejects reports for an item outside the customer's order", async () => {
    const findFirst = vi.fn().mockResolvedValue(null);
    const create = vi.fn();
    const service = makeService({ findFirst }, { create });

    await expect(
      service.createProductReport(4, 5, 7, 'Damaged product'),
    ).rejects.toThrow('Order item not found');
    expect(create).not.toHaveBeenCalled();
  });

  it('rejects reports before delivery', async () => {
    const create = vi.fn();
    const service = makeService(
      {
        findFirst: vi.fn().mockResolvedValue({
          id: 7,
          status: OrderStatus.PROCESSING,
        }),
      },
      { create },
    );

    await expect(
      service.createProductReport(4, 5, 7, 'Damaged product'),
    ).rejects.toThrow('You can report this product after delivery');
    expect(create).not.toHaveBeenCalled();
  });
});

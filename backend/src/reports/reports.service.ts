import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { OrderStatus } from '../generated/prisma/enums';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class ReportsService {
  constructor(private prisma: PrismaService) {}

  async createProductReport(
    userId: number,
    orderId: number,
    orderItemId: number,
    report: string,
  ) {
    const trimmedReport = report.trim();
    if (!trimmedReport) {
      throw new BadRequestException('Report message cannot be empty');
    }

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
      throw new ConflictException(
        'You can report this product after delivery',
      );
    }

    return this.prisma.productReport.create({
      data: { userId, orderItemId, report: trimmedReport },
    });
  }

  getAdminReports() {
    return this.prisma.productReport.findMany({
      include: {
        user: { select: { username: true } },
        orderItem: {
          include: {
            order: { select: { id: true } },
            product: {
              include: {
                admin: {
                  select: {
                    username: true,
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
  }
}

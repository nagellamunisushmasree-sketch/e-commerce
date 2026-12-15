
import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class UsersService {
  constructor(private prisma: PrismaService) {}

  async getProfile(userId: number) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        username: true,
        role: true,
        createdAt: true,
      },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return user;
  }
  async deleteProfile(userId: number) {
    return this.prisma.$transaction(async (tx) => {
      await tx.order.deleteMany({
        where: { userId },
      });
      await tx.user.delete({
        where: { id: userId },
      });
      return {
        message: 'User deleted successfully',
      };
    });
  }
}

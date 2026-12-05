import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { UserRole } from '../common/enums/user-role.enum';
import { RealtimeGateway } from '../realtime/realtime.gateway';

@Injectable()
export class ChatService {
  constructor(
    private prisma: PrismaService,
    private realtime: RealtimeGateway,
  ) {}

  // ----- Client side -----

  async getClientMessages(userId: number) {
    const messages = await this.prisma.chatMessage.findMany({
      where: { userId },
      orderBy: { createdAt: 'asc' },
    });

    // Admin replies the client is now looking at count as read.
    await this.prisma.chatMessage.updateMany({
      where: { userId, senderRole: UserRole.ADMIN, readByClient: false },
      data: { readByClient: true },
    });

    return messages;
  }

  async sendClientMessage(userId: number, body: string) {
    const message = await this.prisma.chatMessage.create({
      data: {
        userId,
        senderRole: UserRole.CLIENT,
        body,
        readByClient: true,
        readByAdmin: false,
      },
    });

    this.realtime.notifyAdmins('chat:message', { userId, message });
    return message;
  }

  // ----- Admin side -----

  async getConversations() {
    const clients = await this.prisma.user.findMany({
      where: {
        role: UserRole.CLIENT,
        chatMessages: { some: {} },
      },
      select: {
        id: true,
        username: true,
        chatMessages: {
          orderBy: { createdAt: 'desc' },
          take: 1,
          select: { body: true, createdAt: true, senderRole: true },
        },
      },
    });

    const unread = await this.prisma.chatMessage.groupBy({
      by: ['userId'],
      where: { senderRole: UserRole.CLIENT, readByAdmin: false },
      _count: { _all: true },
    });
    const unreadByUser = new Map(
      unread.map((row) => [row.userId, row._count._all]),
    );

    return clients
      .map((client) => {
        const last = client.chatMessages[0];
        return {
          userId: client.id,
          username: client.username,
          lastMessage: last?.body ?? '',
          lastMessageAt: last?.createdAt ?? null,
          lastSenderRole: last?.senderRole ?? null,
          unreadCount: unreadByUser.get(client.id) ?? 0,
        };
      })
      .sort(
        (a, b) =>
          new Date(b.lastMessageAt ?? 0).getTime() -
          new Date(a.lastMessageAt ?? 0).getTime(),
      );
  }

  async getAdminThread(clientId: number) {
    await this.assertClient(clientId);

    const messages = await this.prisma.chatMessage.findMany({
      where: { userId: clientId },
      orderBy: { createdAt: 'asc' },
    });

    // Opening the thread marks the client's messages as read by admin.
    await this.prisma.chatMessage.updateMany({
      where: { userId: clientId, senderRole: UserRole.CLIENT, readByAdmin: false },
      data: { readByAdmin: true },
    });

    return messages;
  }

  async replyToClient(clientId: number, body: string) {
    await this.assertClient(clientId);

    const message = await this.prisma.chatMessage.create({
      data: {
        userId: clientId,
        senderRole: UserRole.ADMIN,
        body,
        readByAdmin: true,
        readByClient: false,
      },
    });

    this.realtime.notifyUser(clientId, 'chat:message', message);
    // Other admin screens also show the reply without refetching.
    this.realtime.notifyAdmins('chat:message', { userId: clientId, message });
    return message;
  }

  private async assertClient(clientId: number) {
    const client = await this.prisma.user.findFirst({
      where: { id: clientId, role: UserRole.CLIENT },
      select: { id: true },
    });
    if (!client) throw new NotFoundException('Customer not found');
  }
}

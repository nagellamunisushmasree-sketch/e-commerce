
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { Server, Socket } from 'socket.io';
import { UserRole } from '../common/enums/user-role.enum';
import { PrismaService } from '../prisma/prisma.service';

const ADMIN_ROOM = 'realtime-admins';

const userRoom = (userId: number) => `realtime-user-${userId}`;

// Same origin rules as the HTTP CORS setup in main.ts.
const allowedOrigins = [
  /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/,
  /^http:\/\/\d+\.\d+\.\d+\.\d+(?::\d+)?$/,
];

@WebSocketGateway({
  cors: {
    origin: (
      origin: string | undefined,
      callback: (err: Error | null, allow?: boolean) => void,
    ) => {
      callback(
        null,
        !origin || allowedOrigins.some((pattern) => pattern.test(origin)),
      );
    },
    credentials: true,
  },
})
export class RealtimeGateway implements OnGatewayConnection {
  @WebSocketServer()
  private server: Server;

  constructor(
    private jwtService: JwtService,
    private config: ConfigService,
    private prisma: PrismaService,
  ) {}

  // Each socket is placed in a room based on the verified token.
  // Connections without a valid token are dropped.
  async handleConnection(client: Socket) {
    const token = client.handshake.auth?.token as string | undefined;

    try {
      const payload = await this.jwtService.verifyAsync<{
        sub: number;
        role: string;
      }>(token ?? '', {
        secret: this.config.getOrThrow<string>('JWT_SECRET'),
      });

      client.data.userId = payload.sub;
      client.data.role = payload.role;

      if (payload.role === UserRole.ADMIN) {
        await client.join(ADMIN_ROOM);
      } else if (payload.role === UserRole.CLIENT) {
        await client.join(userRoom(payload.sub));
      } else {
        client.disconnect(true);
      }
    } catch {
      client.disconnect(true);
    }
  }

  // Sends an event to every signed-in admin.
  notifyAdmins(event: string, payload?: unknown) {
    this.server?.to(ADMIN_ROOM).emit(event, payload);
  }

  // Sends an event to one customer's open screens.
  notifyUser(userId: number, event: string, payload?: unknown) {
    this.server?.to(userRoom(userId)).emit(event, payload);
  }

  // Marks chat messages as read when the person has the chat open.
  @SubscribeMessage('chat:read')
  async handleChatRead(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: { userId?: unknown },
  ) {
    if (client.data.role === UserRole.ADMIN) {
      const customerId = Number(body?.userId);
      if (!Number.isInteger(customerId)) return;

      await this.prisma.chatMessage.updateMany({
        where: {
          userId: customerId,
          senderRole: UserRole.CLIENT,
          readByAdmin: false,
        },
        data: { readByAdmin: true },
      });
    } else if (client.data.role === UserRole.CLIENT) {
      await this.prisma.chatMessage.updateMany({
        where: {
          userId: client.data.userId,
          senderRole: UserRole.ADMIN,
          readByClient: false,
        },
        data: { readByClient: true },
      });
    }
  }

  // Notifies admins when a client starts typing.
  @SubscribeMessage('chat:typing')
  handleTyping(@ConnectedSocket() client: Socket) {
    if (client.data.role !== UserRole.CLIENT) return;

    this.notifyAdmins('chat:typing', {
      userId: client.data.userId,
    });
  }

  // Notifies admins when a client stops typing.
  @SubscribeMessage('chat:stop-typing')
  handleStopTyping(@ConnectedSocket() client: Socket) {
    if (client.data.role !== UserRole.CLIENT) return;

    this.notifyAdmins('chat:stop-typing', {
      userId: client.data.userId,
    });
  }
}

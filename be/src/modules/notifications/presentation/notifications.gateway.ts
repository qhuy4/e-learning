import {
  WebSocketGateway,
  WebSocketServer,
  OnGatewayConnection,
  OnGatewayDisconnect,
} from '@nestjs/websockets';
import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Server, Socket } from 'socket.io';

import {
  clientBaseUrl,
  instructorBaseUrl,
  adminBaseUrl,
} from '@/common/utils/frontend-url.util';

interface AuthedSocket extends Socket {
  data: { userId?: number };
}

const roomFor = (userId: number) => `user:${userId}`;

@WebSocketGateway({
  cors: {
    origin: [
      'http://localhost:5173',
      'http://localhost:5174',
      'http://localhost:5175',
      clientBaseUrl(),
      instructorBaseUrl(),
      adminBaseUrl(),
    ].filter(Boolean) as string[],
    credentials: true,
  },
  transports: ['websocket', 'polling'],
  path: '/ws',
})
export class NotificationsGateway
  implements OnGatewayConnection, OnGatewayDisconnect
{
  private readonly logger = new Logger(NotificationsGateway.name);

  @WebSocketServer()
  server: Server;

  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  handleConnection(client: AuthedSocket) {
    this.logger.log(`socket connecting: ${client.id} from ${client.handshake.address}`);
    try {
      const token: string | undefined =
        (client.handshake.auth?.token as string | undefined) ??
        (client.handshake.query?.token as string | undefined);

      if (!token) {
        this.logger.warn(`socket ${client.id}: missing auth token`);
        client.emit('error', { message: 'Missing auth token' });
        client.disconnect(true);
        return;
      }

      const secret = this.configService.get<string>(
        'JWT_SECRET',
        'elearning-jwt-secret-key-2026',
      );
      const payload = this.jwtService.verify<{ sub: number }>(token, { secret });
      const userId = Number(payload.sub);
      if (!userId) {
        this.logger.warn(`socket ${client.id}: no sub in token`);
        client.disconnect(true);
        return;
      }

      client.data.userId = userId;
      client.join(roomFor(userId));
      this.logger.log(`socket ${client.id} joined ${roomFor(userId)}`);
      client.emit('connected', { userId });
    } catch (err) {
      this.logger.warn(
        `Socket handshake failed for ${client.id}: ${(err as Error).message}`,
      );
      client.emit('error', { message: 'Invalid auth token' });
      client.disconnect(true);
    }
  }

  handleDisconnect(client: AuthedSocket) {
    if (client.data?.userId) {
      this.logger.log(`socket ${client.id} left ${roomFor(client.data.userId)}`);
      client.leave(roomFor(client.data.userId));
    }
  }

  pushToUser(userId: number, packet: { event: string; payload: unknown }) {
    if (!this.server) {
      this.logger.warn('pushToUser: server is undefined');
      return;
    }
    const room = roomFor(userId);
    const sockets = this.server.sockets.adapter.rooms.get(room);
    this.logger.log(
      `pushToUser → ${room} (open sockets: ${sockets?.size ?? 0}) event=${packet.event}`,
    );
    this.server.to(room).emit(packet.event, packet.payload);
  }

  pushToUsers(
    userIds: number[],
    packet: { event: string; payload: unknown },
  ) {
    if (!this.server || !userIds.length) return;
    for (const id of userIds) {
      this.server.to(roomFor(id)).emit(packet.event, packet.payload);
    }
  }
}

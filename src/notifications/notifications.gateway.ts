import { Logger } from '@nestjs/common';
import {
  OnGatewayConnection,
  OnGatewayDisconnect,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service';
import { Server, Socket } from 'socket.io';
import { UserStatus } from '@prisma/client';
import { EmailNotificationPayload } from './dto/email-notification.dto';

const allowedOrigins = Array.from(
  new Set(
    [
      process.env.FRONTEND_URL,
      'https://app.deductivlabs.com',
      'http://localhost:3000',
    ].filter(Boolean) as string[],
  ),
);

@WebSocketGateway({
  namespace: '/notifications',
  cors: {
    origin: allowedOrigins,
    credentials: true,
  },
})
export class NotificationsGateway
  implements OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(NotificationsGateway.name);
  private readonly clients = new Map<string, Set<Socket>>();

  constructor(
    private readonly jwtService: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  async handleConnection(client: Socket): Promise<void> {
    try {
      const userId = await this.authenticateClient(client);
      this.registerClient(userId, client);
      client.emit('notifications.connected', { userId });
      this.logger.debug(
        `Client connected for user ${userId}. Active sockets: ${
          this.clients.get(userId)?.size ?? 0
        }`,
      );
      this.logActiveClients();
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unauthorized connection';
      this.logger.warn(`Rejecting websocket connection: ${message}`);
      client.emit('notifications.error', { message: 'unauthorized' });
      setTimeout(() => client.disconnect(true), 0);
    }
  }

  handleDisconnect(client: Socket): void {
    const userId = client.data?.userId as string | undefined;
    if (!userId) {
      return;
    }
    const sockets = this.clients.get(userId);
    if (!sockets) {
      return;
    }

    sockets.delete(client);
    if (sockets.size === 0) {
      this.clients.delete(userId);
    }

    this.logger.debug(
      `Client disconnected for user ${userId}. Remaining sockets: ${sockets.size}`,
    );
    this.logActiveClients();
  }

  emitEmailNotification(userId: string, payload: EmailNotificationPayload): void {
    const sockets = this.clients.get(userId);
    if (!sockets || sockets.size === 0) {
      this.logger.warn(
        `No active websocket clients for user ${userId}; skipping notification.`,
      );
      return;
    }

    this.logger.log(
      `📢 Emitting ${payload.type} notification to user ${userId} for task ${payload.taskId ?? 'n/a'} | sockets=${sockets.size}`,
    );
    for (const socket of sockets) {
      socket.emit('email.notification', payload);
    }
  }

  private async authenticateClient(client: Socket): Promise<string> {
    const token = this.extractToken(client);
    if (!token) {
      throw new Error('Missing authorization token');
    }

    let payload: { sub?: string };
    try {
      payload = await this.jwtService.verifyAsync<{ sub: string }>(token);
    } catch (error) {
      throw new Error('Invalid authorization token');
    }

    if (!payload?.sub) {
      throw new Error('Invalid token payload');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      select: { id: true, status: true },
    });

    if (!user) {
      throw new Error('User not found for token');
    }

    if (user.status === UserStatus.DISABLED) {
      throw new Error('User account is disabled');
    }

    client.data.userId = user.id;
    return user.id;
  }

  private extractToken(client: Socket): string | null {
    const auth = client.handshake?.auth;
    const headers = client.handshake?.headers;
    const query = client.handshake?.query;

    const candidates: unknown[] = [];
    if (auth && typeof auth === 'object') {
      candidates.push((auth as Record<string, unknown>).token);
      candidates.push(
        (auth as Record<string, unknown>).authorization ??
          (auth as Record<string, unknown>).Authorization,
      );
    }
    if (headers && typeof headers === 'object') {
      candidates.push(headers.authorization);
      candidates.push(headers.Authorization);
    }
    if (query && typeof query === 'object') {
      candidates.push((query as Record<string, unknown>).token);
    }

    for (const candidate of candidates) {
      const token = this.normalizeTokenValue(candidate);
      if (token) {
        return token;
      }
    }

    return null;
  }

  private normalizeTokenValue(value: unknown): string | null {
    if (!value) {
      return null;
    }
    const token =
      Array.isArray(value) && value.length > 0
        ? value[0]
        : (value as string | undefined);

    if (!token || typeof token !== 'string') {
      return null;
    }

    return token.startsWith('Bearer ') ? token.slice(7) : token;
  }

  private registerClient(userId: string, client: Socket): void {
    let sockets = this.clients.get(userId);
    if (!sockets) {
      sockets = new Set();
      this.clients.set(userId, sockets);
    }
    sockets.add(client);
  }

  private logActiveClients(): void {
    if (this.clients.size === 0) {
      this.logger.log('No active websocket clients.');
      return;
    }

    const summary = Array.from(this.clients.entries()).map(
      ([userId, sockets]) => `${userId}:${sockets.size}`,
    );
    this.logger.log(
      `Active websocket clients -> ${summary.join(' | ')}`,
    );
  }
}

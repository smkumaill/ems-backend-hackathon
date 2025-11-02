import {
  Controller,
  Get,
  Patch,
  Param,
  UseGuards,
  Req,
  Query,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import {
  NotificationsService,
  PersistedEmailNotification,
} from './notifications.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { Request } from 'express';

interface AuthenticatedRequest extends Request {
  user: {
    id: string;
    email: string;
    name?: string | null;
    roles?: string[];
  };
}

@ApiTags('notifications')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('notifications/email')
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Get()
  @ApiOperation({ summary: 'List email notifications for the current user' })
  @ApiResponse({ status: 200, description: 'Returns email notifications' })
  async listEmailNotifications(
    @Req() req: AuthenticatedRequest,
    @Query('status') status?: 'unread' | 'read',
  ): Promise<PersistedEmailNotification[]> {
    return this.notificationsService.getEmailNotifications(req.user.id, status);
  }

  @Patch(':id/read')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Mark an email notification as read' })
  @ApiResponse({ status: 200, description: 'Notification marked as read' })
  async markEmailNotificationAsRead(
    @Param('id') id: string,
    @Req() req: AuthenticatedRequest,
  ): Promise<PersistedEmailNotification> {
    return this.notificationsService.markEmailNotificationAsRead(
      req.user.id,
      id,
    );
  }

  @Patch('read-all')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Mark all email notifications as read' })
  @ApiResponse({ status: 200, description: 'Number of notifications updated' })
  async markAllEmailNotificationsAsRead(
    @Req() req: AuthenticatedRequest,
  ): Promise<{ updated: number }> {
    const updated =
      await this.notificationsService.markAllEmailNotificationsAsRead(
        req.user.id,
      );
    return { updated };
  }
}

import {
  Body,
  Controller,
  Delete,
  Get,
  Logger,
  Param,
  Post,
  Req,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { AuthService } from './auth.service';
import type { AuthResponse, RequestContext } from './auth.service';
import type { UserRole } from '@prisma/client';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { JwtAuthGuard } from './guards/jwt-auth.guard';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  private readonly logger = new Logger(AuthController.name);

  constructor(private readonly authService: AuthService) {}

  private getRequestWithUser(req: Request) {
    return req as Request & {
      user?: {
        id: string;
        roles?: UserRole[];
      };
    };
  }

  @Post('register')
  @ApiOperation({ summary: 'Register a new user' })
  async register(
    @Body() dto: RegisterDto,
    @Req() req: Request,
  ): Promise<AuthResponse> {
    this.logger.debug(`Register request for ${dto.email}`);
    return this.authService.register(dto, this.extractRequestContext(req));
  }

  @Post('login')
  @ApiOperation({ summary: 'Authenticate user credentials' })
  async login(
    @Body() dto: LoginDto,
    @Req() req: Request,
  ): Promise<AuthResponse> {
    this.logger.debug(`Login request for ${dto.email}`);
    return this.authService.login(dto, this.extractRequestContext(req));
  }

  @Post('refresh')
  @ApiOperation({ summary: 'Refresh access token using refresh token' })
  async refresh(
    @Body() dto: RefreshTokenDto,
    @Req() req: Request,
  ): Promise<AuthResponse> {
    return this.authService.refresh(
      dto.refreshToken,
      this.extractRequestContext(req),
    );
  }

  @Post('logout')
  @ApiOperation({ summary: 'Revoke refresh token and logout user' })
  async logout(@Body() dto: RefreshTokenDto): Promise<{ success: boolean }> {
    return this.authService.logout(dto.refreshToken);
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get the authenticated user profile' })
  async me(@Req() req: Request) {
    const user = this.getRequestWithUser(req).user;
    if (!user) {
      throw new UnauthorizedException(
        'Unable to retrieve your profile. Please log in again.',
      );
    }
    return user;
  }

  @Get('sessions')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List active sessions for current user' })
  async sessions(@Req() req: Request) {
    const user = this.getRequestWithUser(req).user;
    if (!user?.id) {
      throw new UnauthorizedException(
        'Unable to retrieve sessions. Please log in again.',
      );
    }
    return this.authService.getActiveSessions(user.id);
  }

  @Delete('sessions/:id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Revoke a specific session by id' })
  async revokeSession(@Param('id') sessionId: string, @Req() req: Request) {
    const user = this.getRequestWithUser(req).user;
    if (!user?.id) {
      throw new UnauthorizedException(
        'Unable to revoke session. Please log in again.',
      );
    }
    return this.authService.revokeSession(user.id, sessionId);
  }

  private extractRequestContext(req: Request): RequestContext {
    return {
      userAgent: req.get('user-agent'),
      ipAddress:
        (req.headers['x-forwarded-for'] as string) ??
        req.socket?.remoteAddress ??
        undefined,
    };
  }
}

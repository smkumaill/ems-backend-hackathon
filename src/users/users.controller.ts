import {
  BadRequestException,
  Body,
  Controller,
  Get,
  ForbiddenException,
  Logger,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiBearerAuth,
} from '@nestjs/swagger';
import type { Request } from 'express';
import { UsersService } from './users.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '@prisma/client';
import { CreateUserDto } from './dto/create-user.dto';

@ApiTags('users')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('users')
export class UsersController {
  private readonly logger = new Logger(UsersController.name);

  constructor(private readonly usersService: UsersService) {}

  private getRequestWithUser(req: Request) {
    return req as Request & {
      user?: {
        id: string;
        roles?: UserRole[];
        organizationId?: string | null;
        organization?: {
          id?: string | null;
        } | null;
      };
    };
  }

  @Post()
  @Roles(UserRole.ADMIN, UserRole.OWNER)
  @ApiOperation({ summary: 'Create or get existing user' })
  @ApiResponse({
    status: 201,
    description: 'User created or retrieved successfully',
  })
  async create(@Body() dto: CreateUserDto, @Req() req: Request) {
    const requester = this.getRequestWithUser(req).user;
    const fallbackOrganizationId =
      (requester?.organization as { id?: string } | undefined)?.id ??
      (requester as { organizationId?: string } | undefined)?.organizationId ??
      null;
    const organizationId =
      dto.organizationId ?? fallbackOrganizationId ?? undefined;

    if (!organizationId && !dto.organizationName) {
      throw new BadRequestException(
        'Provide organizationId, organizationName, or authenticate with an organization.',
      );
    }

    this.logger.log(
      `Creating or finding user: ${dto.email} (organization: ${
        organizationId ?? dto.organizationName ?? 'unspecified'
      })`,
    );
    const user = await this.usersService.createOrGetUserByEmail(dto.email, {
      name: dto.name,
      organizationId,
      organizationName: dto.organizationName,
      organizationDomain: dto.organizationDomain,
    });
    this.logger.log(`User ${user.id} ready (${user.email})`);
    return user;
  }

  @Get()
  @Roles(UserRole.ADMIN, UserRole.OWNER)
  @ApiOperation({ summary: 'Get all users' })
  @ApiResponse({ status: 200, description: 'Returns all users' })
  async findAll() {
    return this.usersService.findAll();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get user by ID' })
  @ApiResponse({ status: 200, description: 'Returns user' })
  async findOne(@Param('id') id: string, @Req() req: Request) {
    const requester = this.getRequestWithUser(req).user;
    const isSelf = requester?.id === id;
    const elevatedRoles: UserRole[] = [UserRole.ADMIN, UserRole.OWNER];
    const hasAdminRole = (requester?.roles ?? []).some((role) =>
      elevatedRoles.includes(role),
    );

    if (!isSelf && !hasAdminRole) {
      // Users without elevated roles can only view themselves
      throw new ForbiddenException('Not authorized to access this user');
    }

    return this.usersService.findOne(id);
  }
}

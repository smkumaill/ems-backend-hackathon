import {
  Body,
  Controller,
  Get,
  Logger,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { Request } from 'express';
import { OrganizationsService } from './organizations.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Public } from '../auth/decorators/public.decorator';
import { UserRole } from '@prisma/client';
import { CreateOrganizationDto } from './dto/create-organization.dto';

@ApiTags('organizations')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('organizations')
export class OrganizationsController {
  private readonly logger = new Logger(OrganizationsController.name);

  constructor(
    private readonly organizationsService: OrganizationsService,
  ) {}

  private getRequestWithUser(req: Request) {
    return req as Request & {
      user?: {
        id: string;
        organizationId?: string | null;
        roles?: UserRole[];
      };
    };
  }

  @Post()
  @Roles(UserRole.OWNER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Create a new organization' })
  @ApiResponse({ status: 201, description: 'Organization created' })
  async create(@Body() dto: CreateOrganizationDto) {
    this.logger.log(`Creating organization: ${dto.name}`);
    return this.organizationsService.create(dto);
  }

  @Get()
  @Public()
  @ApiOperation({ summary: 'List all organizations (public)' })
  @ApiResponse({ status: 200, description: 'Organizations returned' })
  async findAll() {
    this.logger.log('Fetching all organizations');
    return this.organizationsService.findAll();
  }

  @Get('me')
  @ApiOperation({ summary: 'Get the organization for the current user' })
  @ApiResponse({ status: 200, description: 'Returns user organization' })
  async findMine(@Req() req: Request) {
    const { user } = this.getRequestWithUser(req);
    if (!user?.organizationId) {
      this.logger.warn(
        `User ${user?.id ?? 'unknown'} is missing organization association`,
      );
      return null;
    }

    return this.organizationsService.findOne(user.organizationId);
  }

  @Get(':id')
  @Roles(UserRole.OWNER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Get an organization by id' })
  @ApiResponse({ status: 200, description: 'Organization returned' })
  async findOne(@Param('id') id: string) {
    this.logger.log(`Fetching organization ${id}`);
    return this.organizationsService.findOne(id);
  }
}

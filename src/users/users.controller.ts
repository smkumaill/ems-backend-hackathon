import { Controller, Get, Post, Body, Param, Logger } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { PrismaService } from '../prisma/prisma.service';

@ApiTags('users')
@Controller('users')
export class UsersController {
  private readonly logger = new Logger(UsersController.name);

  constructor(private readonly prisma: PrismaService) {}

  @Post()
  @ApiOperation({ summary: 'Create or get existing user' })
  @ApiResponse({ status: 201, description: 'User created or retrieved successfully' })
  async create(@Body('email') email: string, @Body('name') name?: string) {
    this.logger.log(`Creating or finding user: ${email}`);
    
    // Use upsert to create if doesn't exist, or return existing user
    const user = await this.prisma.user.upsert({
      where: { email },
      update: {}, // Don't update anything if exists
      create: {
        email,
        name,
      },
    });

    this.logger.log(`User ${user.id} ready (${user.email})`);
    return user;
  }

  @Get()
  @ApiOperation({ summary: 'Get all users' })
  @ApiResponse({ status: 200, description: 'Returns all users' })
  async findAll() {
    return this.prisma.user.findMany({
      select: {
        id: true,
        email: true,
        name: true,
        gmailConnected: true,
        gmailEmail: true,
        createdAt: true,
        updatedAt: true,
      },
    });
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get user by ID' })
  @ApiResponse({ status: 200, description: 'Returns user' })
  async findOne(@Param('id') id: string) {
    return this.prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        email: true,
        name: true,
        gmailConnected: true,
        gmailEmail: true,
        gmailTokenExpiry: true,
        createdAt: true,
        updatedAt: true,
      },
    });
  }
}

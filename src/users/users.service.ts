import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuthProvider, UserRole, UserStatus } from '@prisma/client';
import { OrganizationsService } from '../organizations/organizations.service';

export interface CreateUserWithOrganizationOptions {
  name?: string;
  organizationId?: string;
  organizationName?: string;
  organizationDomain?: string;
}

@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly organizationsService: OrganizationsService,
  ) {}

  async createOrGetUserByEmail(
    email: string,
    options: CreateUserWithOrganizationOptions,
  ) {
    const sanitizedEmail = email.trim().toLowerCase();
    const nameValue =
      typeof options.name === 'string' ? options.name.trim() : options.name;
    const organizationId = options.organizationId?.trim();
    const organizationName = options.organizationName
      ? options.organizationName.trim()
      : undefined;
    const organizationDomain = options.organizationDomain
      ? options.organizationDomain.trim()
      : undefined;

    this.logger.log(`Upserting user for email ${sanitizedEmail}`);

    if (!organizationId && !organizationName) {
      throw new BadRequestException(
        'organizationId or organizationName is required',
      );
    }

    let resolvedOrganizationId = organizationId ?? null;
    if (organizationId) {
      await this.organizationsService.findOne(organizationId);
    } else if (organizationName) {
      const organization =
        await this.organizationsService.upsertByName(
          organizationName,
          organizationDomain,
        );
      resolvedOrganizationId = organization.id;
    }

    if (!resolvedOrganizationId) {
      throw new BadRequestException('Unable to determine organization');
    }

    const existingUser = await this.prisma.user.findUnique({
      where: { email: sanitizedEmail },
      select: { id: true, organizationId: true },
    });

    if (existingUser) {
      if (
        existingUser.organizationId &&
        existingUser.organizationId !== resolvedOrganizationId
      ) {
        throw new ConflictException(
          'User already belongs to a different organization',
        );
      }

      return this.prisma.user.update({
        where: { id: existingUser.id },
        data: {
          name: nameValue ?? undefined,
          organizationId:
            existingUser.organizationId ?? resolvedOrganizationId,
        },
        select: this.defaultSelect,
      });
    }

    return this.prisma.user.create({
      data: {
        email: sanitizedEmail,
        name: nameValue,
        organizationId: resolvedOrganizationId,
        authProvider: AuthProvider.LOCAL,
        roles: [UserRole.MEMBER],
        status: UserStatus.ACTIVE,
      },
      select: this.defaultSelect,
    });
  }

  async findAll() {
    return this.prisma.user.findMany({
      select: this.defaultSelect,
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: this.defaultSelect,
    });

    if (!user) {
      throw new NotFoundException(`User ${id} not found`);
    }

    return user;
  }

  async findByEmail(email: string) {
    return this.prisma.user.findUnique({
      where: { email },
      select: this.defaultSelect,
    });
  }

  async updateRoles(id: string, roles: UserRole[]) {
    return this.prisma.user.update({
      where: { id },
      data: { roles },
      select: this.defaultSelect,
    });
  }

  async disableUser(id: string) {
    return this.prisma.user.update({
      where: { id },
      data: { status: UserStatus.DISABLED },
      select: this.defaultSelect,
    });
  }

  private get defaultSelect() {
    return {
      id: true,
      email: true,
      name: true,
      roles: true,
      status: true,
      authProvider: true,
      authProviderId: true,
      gmailConnected: true,
      gmailEmail: true,
      lastLogin: true,
      isEmailVerified: true,
      organizationId: true,
      organization: {
        select: {
          id: true,
          name: true,
          domain: true,
          createdAt: true,
          updatedAt: true,
        },
      },
      createdAt: true,
      updatedAt: true,
    };
  }
}

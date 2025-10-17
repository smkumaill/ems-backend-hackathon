import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class OrganizationsService {
  private readonly logger = new Logger(OrganizationsService.name);

  constructor(private readonly prisma: PrismaService) {}

  async create(data: { name: string; domain?: string }) {
    this.logger.log(`Creating organization "${data.name}"`);
    return this.prisma.organization.create({
      data,
      select: this.defaultSelect,
    });
  }

  async findAll() {
    return this.prisma.organization.findMany({
      select: this.defaultSelect,
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string) {
    const organization = await this.prisma.organization.findUnique({
      where: { id },
      select: this.defaultSelect,
    });

    if (!organization) {
      throw new NotFoundException(`Organization ${id} not found`);
    }

    return organization;
  }

  async findByName(name: string) {
    return this.prisma.organization.findUnique({
      where: { name },
      select: this.defaultSelect,
    });
  }

  async findByDomain(domain: string) {
    return this.prisma.organization.findUnique({
      where: { domain },
      select: this.defaultSelect,
    });
  }

  async upsertByName(name: string, domain?: string) {
    this.logger.log(`Ensuring organization "${name}" exists`);
    return this.prisma.organization.upsert({
      where: { name },
      update: {
        domain: domain ?? undefined,
      },
      create: {
        name,
        domain,
      },
      select: this.defaultSelect,
    });
  }

  private get defaultSelect() {
    return {
      id: true,
      name: true,
      domain: true,
      createdAt: true,
      updatedAt: true,
    };
  }
}

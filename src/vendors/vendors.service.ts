import { Injectable, NotFoundException } from '@nestjs/common';
import { CreateVendorDto } from './dto/create-vendor.dto';
import { UpdateVendorDto } from './dto/update-vendor.dto';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class VendorsService {
  constructor(private prisma: PrismaService) {}

  async create(userId: string, createVendorDto: CreateVendorDto) {
    return this.prisma.contact.create({
      data: {
        ...this.mapVendorCreateDto(createVendorDto),
        user: {
          connect: { id: userId },
        },
      },
    });
  }

  async findAll(userId: string, type?: string, category?: string) {
    return this.prisma.contact.findMany({
      where: {
        userId,
        ...(type && { contactType: type }),
        ...(category && { category }),
      },
      orderBy: {
        stars: 'desc',
      },
    });
  }

  async findOne(userId: string, id: string) {
    const contact = await this.prisma.contact.findFirst({
      where: { id, userId },
      include: {
        taskContacts: {
          include: {
            task: {
              include: {
                event: true,
              },
            },
          },
        },
      },
    });

    if (!contact) {
      throw new NotFoundException(`Contact with ID ${id} not found`);
    }

    return contact;
  }

  async update(userId: string, id: string, updateVendorDto: UpdateVendorDto) {
    await this.ensureOwnership(userId, id);

    return this.prisma.contact.update({
      where: { id },
      data: this.mapVendorUpdateDto(updateVendorDto),
    });
  }

  async remove(userId: string, id: string) {
    await this.ensureOwnership(userId, id);

    return this.prisma.contact.delete({
      where: { id },
    });
  }

  async search(userId: string, query: string) {
    return this.prisma.contact.findMany({
      where: {
        userId,
        OR: [
          { name: { contains: query, mode: 'insensitive' } },
          { category: { contains: query, mode: 'insensitive' } },
          { address: { contains: query, mode: 'insensitive' } },
        ],
      },
      orderBy: {
        stars: 'desc',
      },
    });
  }

  private mapVendorCreateDto(dto: CreateVendorDto) {
    const { type, ...rest } = dto;
    return {
      ...rest,
      contactType: type ?? 'vendor',
    };
  }

  private mapVendorUpdateDto(dto: UpdateVendorDto) {
    const { type, ...rest } = dto;
    return {
      ...rest,
      ...(type !== undefined ? { contactType: type } : {}),
    };
  }

  private async ensureOwnership(userId: string, contactId: string) {
    const contact = await this.prisma.contact.findFirst({
      where: { id: contactId, userId },
      select: { id: true },
    });

    if (!contact) {
      throw new NotFoundException(`Contact with ID ${contactId} not found`);
    }
  }
}

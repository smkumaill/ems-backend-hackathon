import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { CreateContactDto } from './dto/create-contact.dto';

@Injectable()
export class ContactsService {
  constructor(private prisma: PrismaService) {}

  async findAll(
    userId: string,
    params?: {
      skip?: number;
      take?: number;
      where?: Prisma.ContactWhereInput;
      orderBy?: Prisma.ContactOrderByWithRelationInput;
    },
  ) {
    const { skip, take, where, orderBy } = params || {};

    return this.prisma.contact.findMany({
      skip,
      take,
      where: {
        ...(where ?? {}),
        userId,
      },
      orderBy,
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
        emails: {
          orderBy: { sentAt: 'desc' },
          take: 10,
        },
      },
    });

    if (!contact) {
      throw new NotFoundException(`Contact with ID ${id} not found`);
    }

    return contact;
  }

  async findByCategory(
    userId: string,
    category: string,
    params?: {
      skip?: number;
      take?: number;
      orderBy?: Prisma.ContactOrderByWithRelationInput;
    },
  ) {
    const { skip, take, orderBy } = params || {};

    return this.prisma.contact.findMany({
      where: { category, userId },
      skip,
      take,
      orderBy,
    });
  }

  async findByType(
    userId: string,
    contactType: string,
    params?: {
      skip?: number;
      take?: number;
      orderBy?: Prisma.ContactOrderByWithRelationInput;
    },
  ) {
    const { skip, take, orderBy } = params || {};

    return this.prisma.contact.findMany({
      where: { contactType, userId },
      skip,
      take,
      orderBy,
    });
  }

  async search(userId: string, query: string) {
    return this.prisma.contact.findMany({
      where: {
        userId,
        OR: [
          { name: { contains: query, mode: 'insensitive' } },
          { email: { contains: query, mode: 'insensitive' } },
          { category: { contains: query, mode: 'insensitive' } },
          { phone: { contains: query, mode: 'insensitive' } },
        ],
      },
      orderBy: { name: 'asc' },
    });
  }

  async getTopRated(
    userId: string,
    minStars: number = 4.5,
    limit: number = 10,
  ) {
    return this.prisma.contact.findMany({
      where: {
        userId,
        stars: { gte: minStars },
      },
      orderBy: [{ stars: 'desc' }, { reviews: 'desc' }],
      take: limit,
    });
  }

  async getCategories(userId: string) {
    const categories = await this.prisma.contact.groupBy({
      by: ['category'],
      where: { userId },
      _count: true,
      orderBy: {
        _count: {
          category: 'desc',
        },
      },
    });

    return categories.map(({ category, _count }) => ({
      category,
      count: _count,
    }));
  }

  async getContactTypes(userId: string) {
    const types = await this.prisma.contact.groupBy({
      by: ['contactType'],
      where: { userId },
      _count: true,
    });

    return types.map(({ contactType, _count }) => ({
      contactType,
      count: _count,
    }));
  }

  async create(userId: string, data: CreateContactDto) {
    return this.prisma.contact.create({
      data: {
        ...data,
        user: {
          connect: { id: userId },
        },
      },
    });
  }

  async createMany(userId: string, data: CreateContactDto[]) {
    if (!data || data.length === 0) return { count: 0 };
    const rows = data.map((d) => ({
      name: d.name,
      category: d.category,
      contactType: d.contactType ?? 'vendor',
      address: d.address ?? null,
      website: d.website ?? null,
      phone: d.phone ?? null,
      email: d.email ?? null,
      stars: d.stars ?? 0,
      reviews: d.reviews ?? 0,
      userId,
    }));

    // Use createMany for efficient bulk insertion
    const result = await this.prisma.contact.createMany({
      data: rows,
      skipDuplicates: true,
    });
    return result; // { count: number }
  }

  async update(userId: string, id: string, data: Prisma.ContactUpdateInput) {
    await this.ensureOwnership(userId, id);

    return this.prisma.contact.update({
      where: { id },
      data,
    });
  }

  async delete(userId: string, id: string) {
    await this.ensureOwnership(userId, id);

    return this.prisma.contact.delete({
      where: { id },
    });
  }

  async deleteMany(userId: string, ids: string[]) {
    if (!ids || ids.length === 0) return { count: 0 };
    const result = await this.prisma.contact.deleteMany({
      where: {
        id: { in: ids },
        userId,
      },
    });
    return result; // { count: number }
  }

  async getStats(userId: string) {
    const [total, avgStars, avgReviews, byCategory, byType] = await Promise.all(
      [
        this.prisma.contact.count({ where: { userId } }),
        this.prisma.contact.aggregate({
          where: { userId },
          _avg: { stars: true },
        }),
        this.prisma.contact.aggregate({
          where: { userId },
          _avg: { reviews: true },
        }),
        this.prisma.contact.groupBy({
          by: ['category'],
          where: { userId },
          _count: true,
        }),
        this.prisma.contact.groupBy({
          by: ['contactType'],
          where: { userId },
          _count: true,
        }),
      ],
    );

    return {
      total,
      averageStars: avgStars._avg.stars,
      averageReviews: avgReviews._avg.reviews,
      byCategory: byCategory.map(({ category, _count }) => ({
        category,
        count: _count,
      })),
      byType: byType.map(({ contactType, _count }) => ({
        contactType,
        count: _count,
      })),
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

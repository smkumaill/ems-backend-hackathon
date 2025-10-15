import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';

@Injectable()
export class ContactsService {
  constructor(private prisma: PrismaService) {}

  async findAll(params?: {
    skip?: number;
    take?: number;
    where?: Prisma.ContactWhereInput;
    orderBy?: Prisma.ContactOrderByWithRelationInput;
  }) {
    const { skip, take, where, orderBy } = params || {};
    
    return this.prisma.contact.findMany({
      skip,
      take,
      where,
      orderBy,
    });
  }

  async findOne(id: string) {
    const contact = await this.prisma.contact.findUnique({
      where: { id },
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

  async findByCategory(category: string, params?: {
    skip?: number;
    take?: number;
    orderBy?: Prisma.ContactOrderByWithRelationInput;
  }) {
    const { skip, take, orderBy } = params || {};
    
    return this.prisma.contact.findMany({
      where: { category },
      skip,
      take,
      orderBy,
    });
  }

  async findByType(contactType: string, params?: {
    skip?: number;
    take?: number;
    orderBy?: Prisma.ContactOrderByWithRelationInput;
  }) {
    const { skip, take, orderBy } = params || {};
    
    return this.prisma.contact.findMany({
      where: { contactType },
      skip,
      take,
      orderBy,
    });
  }

  async search(query: string) {
    return this.prisma.contact.findMany({
      where: {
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

  async getTopRated(minStars: number = 4.5, limit: number = 10) {
    return this.prisma.contact.findMany({
      where: {
        stars: { gte: minStars },
      },
      orderBy: [
        { stars: 'desc' },
        { reviews: 'desc' },
      ],
      take: limit,
    });
  }

  async getCategories() {
    const categories = await this.prisma.contact.groupBy({
      by: ['category'],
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

  async getContactTypes() {
    const types = await this.prisma.contact.groupBy({
      by: ['contactType'],
      _count: true,
    });

    return types.map(({ contactType, _count }) => ({
      contactType,
      count: _count,
    }));
  }

  async create(data: Prisma.ContactCreateInput) {
    return this.prisma.contact.create({
      data,
    });
  }

  async update(id: string, data: Prisma.ContactUpdateInput) {
    const contact = await this.prisma.contact.findUnique({
      where: { id },
    });

    if (!contact) {
      throw new NotFoundException(`Contact with ID ${id} not found`);
    }

    return this.prisma.contact.update({
      where: { id },
      data,
    });
  }

  async delete(id: string) {
    const contact = await this.prisma.contact.findUnique({
      where: { id },
    });

    if (!contact) {
      throw new NotFoundException(`Contact with ID ${id} not found`);
    }

    return this.prisma.contact.delete({
      where: { id },
    });
  }

  async getStats() {
    const [total, avgStars, avgReviews, byCategory, byType] = await Promise.all([
      this.prisma.contact.count(),
      this.prisma.contact.aggregate({
        _avg: { stars: true },
      }),
      this.prisma.contact.aggregate({
        _avg: { reviews: true },
      }),
      this.prisma.contact.groupBy({
        by: ['category'],
        _count: true,
      }),
      this.prisma.contact.groupBy({
        by: ['contactType'],
        _count: true,
      }),
    ]);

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
}

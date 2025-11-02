import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateFeedbackDto } from './dto/create-feedback.dto';
import { QueryFeedbackDto } from './dto/query-feedback.dto';

@Injectable()
export class FeedbackService {
  constructor(private readonly prisma: PrismaService) {}

  private readonly defaultSelect: Prisma.FeedbackSelect = {
    id: true,
    userId: true,
    organizationId: true,
    message: true,
    rating: true,
    category: true,
    context: true,
    contactEmail: true,
    metadata: true,
    createdAt: true,
    updatedAt: true,
    user: {
      select: {
        id: true,
        email: true,
        name: true,
      },
    },
    organization: {
      select: {
        id: true,
        name: true,
      },
    },
  };

  async createForUser(
    userId: string,
    organizationId: string | null | undefined,
    dto: CreateFeedbackDto,
  ) {
    const trimmedCategory = dto.category?.trim();
    const trimmedContext = dto.context?.trim();
    const normalizedEmail = dto.contactEmail?.trim().toLowerCase();

    const data: Prisma.FeedbackCreateInput = {
      message: dto.message,
      rating: dto.rating ?? undefined,
      category: trimmedCategory || undefined,
      context: trimmedContext || undefined,
      contactEmail: normalizedEmail || undefined,
      metadata: (dto.metadata ?? undefined) as
        | Prisma.InputJsonValue
        | undefined,
      user: {
        connect: { id: userId },
      },
    };

    if (organizationId) {
      data.organization = { connect: { id: organizationId } };
    }

    return this.prisma.feedback.create({
      data,
      select: this.defaultSelect,
    });
  }

  async findForOrganization(organizationId: string, query: QueryFeedbackDto) {
    const take = query.take ?? 50;
    const skip = query.skip ?? 0;
    const normalizedCategory = query.category?.trim();

    const where: Prisma.FeedbackWhereInput = {
      organizationId,
    };

    if (query.rating !== undefined) {
      where.rating = query.rating;
    }

    if (normalizedCategory) {
      where.category = {
        equals: normalizedCategory,
        mode: 'insensitive',
      };
    }

    return this.prisma.feedback.findMany({
      where,
      select: this.defaultSelect,
      orderBy: { createdAt: 'desc' },
      take,
      skip,
    });
  }

  async findForUser(userId: string) {
    return this.prisma.feedback.findMany({
      where: { userId },
      select: this.defaultSelect,
      orderBy: { createdAt: 'desc' },
    });
  }
}

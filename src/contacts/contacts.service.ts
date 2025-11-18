import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateContactDto } from './dto/create-contact.dto';
import { UpdateContactDto } from './dto/update-contact.dto';
import { VenueProfileInputDto } from './dto/venue-profile.dto';
import {
  ContactMatchPreviewDto,
  MatchPreviewFiltersDto,
  MatchPreviewRequirementsDto,
} from './dto/match-preview.dto';

type ContactWithVenueProfile = Prisma.ContactGetPayload<{
  include: {
    venueProfile: true;
  };
}>;

type DecoratedContact = ContactWithVenueProfile & {
  matchScore: number | null;
  matchReasons: string[];
};

type MatchingRequirements = {
  seatingCapacity?: number;
  cateringOptions?: string[];
  venueType?: string;
  parkingSpaces?: number;
  hasStage?: boolean;
  hasAvEquipment?: boolean;
  requestedPricePerPerson?: number;
  budgetPerGuest?: number;
  availableDate?: Date;
  eventCity?: string;
  keywords: string[];
};

interface FindContactsParams {
  skip?: number;
  take?: number;
  where?: Prisma.ContactWhereInput;
  orderBy?: Prisma.ContactOrderByWithRelationInput;
  taskId?: string;
}

@Injectable()
export class ContactsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(userId: string, params?: FindContactsParams) {
    const { skip, take, where, orderBy, taskId } = params || {};

    const contacts = await this.prisma.contact.findMany({
      skip,
      take,
      where: {
        ...(where ?? {}),
        // Removed userId filter to return all contacts
      },
      orderBy,
      include: {
        venueProfile: true,
      },
    });

    return this.decorateContacts(userId, contacts, taskId);
  }

  async findOne(userId: string, id: string) {
    const contact = await this.prisma.contact.findFirst({
      where: { id, userId },
      include: {
        venueProfile: true,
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
    params?: Omit<FindContactsParams, 'where'>,
  ) {
    const { skip, take, orderBy, taskId } = params || {};

    const contacts = await this.prisma.contact.findMany({
      where: { category },
      skip,
      take,
      orderBy,
      include: {
        venueProfile: true,
      },
    });

    return this.decorateContacts(userId, contacts, taskId);
  }

  async findByType(
    userId: string,
    contactType: string,
    params?: Omit<FindContactsParams, 'where'>,
  ) {
    const { skip, take, orderBy, taskId } = params || {};

    const contacts = await this.prisma.contact.findMany({
      where: { contactType },
      skip,
      take,
      orderBy,
      include: {
        venueProfile: true,
      },
    });

    return this.decorateContacts(userId, contacts, taskId);
  }

  async search(userId: string, query: string, taskId?: string) {
    const contacts = await this.prisma.contact.findMany({
      where: {
        OR: [
          { name: { contains: query, mode: 'insensitive' } },
          { email: { contains: query, mode: 'insensitive' } },
          { category: { contains: query, mode: 'insensitive' } },
          { phone: { contains: query, mode: 'insensitive' } },
        ],
      },
      orderBy: { name: 'asc' },
      include: {
        venueProfile: true,
      },
    });

    return this.decorateContacts(userId, contacts, taskId);
  }

  async previewMatches(userId: string, dto: ContactMatchPreviewDto) {
    const filters = dto.filters ?? {};
    const where = this.buildWhereClause(userId, filters);

    const orderBy: Prisma.ContactOrderByWithRelationInput = filters.orderBy
      ? ({
          [filters.orderBy]: filters.orderDirection ?? 'asc',
        } as Prisma.ContactOrderByWithRelationInput)
      : { name: 'asc' };

    const contacts = await this.prisma.contact.findMany({
      where,
      include: {
        venueProfile: true,
      },
      orderBy,
      ...(filters.limit ? { take: filters.limit } : {}),
    });

    const requirements = this.normalizeRequirements(dto.requirements);

    return this.decorateContacts(userId, contacts, undefined, requirements);
  }

  async getTopRated(
    userId: string,
    minStars: number = 4.5,
    limit: number = 10,
    taskId?: string,
  ) {
    const contacts = await this.prisma.contact.findMany({
      where: {
        stars: { gte: minStars },
      },
      orderBy: [{ stars: 'desc' }, { reviews: 'desc' }],
      take: limit,
      include: {
        venueProfile: true,
      },
    });

    return this.decorateContacts(userId, contacts, taskId);
  }

  async getCategories(userId: string) {
    const categories = await this.prisma.contact.groupBy({
      by: ['category'],
      where: {},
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

  private buildWhereClause(
    userId: string,
    filters: MatchPreviewFiltersDto,
  ): Prisma.ContactWhereInput {
    const where: Prisma.ContactWhereInput = {
      // Removed userId filter to return all contacts
    };

    if (filters.contactType) {
      where.contactType = filters.contactType;
    }

    if (filters.category) {
      where.category = filters.category;
    }

    if (filters.minStars !== undefined) {
      where.stars = { gte: filters.minStars };
    }

    if (filters.search) {
      where.OR = [
        { name: { contains: filters.search, mode: 'insensitive' } },
        { email: { contains: filters.search, mode: 'insensitive' } },
        { category: { contains: filters.search, mode: 'insensitive' } },
        { phone: { contains: filters.search, mode: 'insensitive' } },
      ];
    }

    return where;
  }

  private normalizeRequirements(
    input?: MatchPreviewRequirementsDto,
  ): MatchingRequirements | undefined {
    if (!input) {
      return undefined;
    }

    const requirements: MatchingRequirements = {
      keywords: [],
    };

    let hasValue = false;

    const seatingCapacity = this.toNumber(input.seatingCapacity as unknown);
    if (seatingCapacity !== undefined) {
      requirements.seatingCapacity = seatingCapacity;
      hasValue = true;
    }

    if (input.cateringOptions && input.cateringOptions.length > 0) {
      requirements.cateringOptions = Array.from(
        new Set(
          input.cateringOptions
            .map((option) => this.toString(option))
            .filter((option): option is string => !!option),
        ),
      );
      if (requirements.cateringOptions.length > 0) {
        hasValue = true;
      }
    }

    const venueType = this.toString(input.venueType);
    if (venueType) {
      requirements.venueType = venueType;
      hasValue = true;
    }

    const parkingSpaces = this.toNumber(input.parkingSpaces as unknown);
    if (parkingSpaces !== undefined) {
      requirements.parkingSpaces = parkingSpaces;
      hasValue = true;
    }

    const hasStage = this.toBoolean(input.hasStage as unknown);
    if (hasStage !== undefined) {
      requirements.hasStage = hasStage;
      hasValue = true;
    }

    const hasAvEquipment = this.toBoolean(input.hasAvEquipment as unknown);
    if (hasAvEquipment !== undefined) {
      requirements.hasAvEquipment = hasAvEquipment;
      hasValue = true;
    }

    const requestedPrice = this.toNumber(input.requestedPricePerPerson as unknown);
    if (requestedPrice !== undefined) {
      requirements.requestedPricePerPerson = requestedPrice;
      hasValue = true;
    }

    const budgetPerGuest = this.toNumber(input.budgetPerGuest as unknown);
    if (budgetPerGuest !== undefined) {
      requirements.budgetPerGuest = budgetPerGuest;
      hasValue = true;
    }

    const availableDate = this.toDate(input.availableDate);
    if (availableDate) {
      requirements.availableDate = availableDate;
      hasValue = true;
    }

    const eventCity = this.toString(input.eventCity);
    if (eventCity) {
      requirements.eventCity = eventCity;
      hasValue = true;
    }

    const keywords = new Set<string>();
    if (input.keywords) {
      input.keywords
        .map((keyword) => this.toString(keyword))
        .filter((keyword): keyword is string => !!keyword)
        .map((keyword) => keyword.toLowerCase())
        .forEach((keyword) => keywords.add(keyword));
    }

    if (input.keywordText) {
      this.extractKeywords([input.keywordText])
        .map((keyword) => keyword.toLowerCase())
        .forEach((keyword) => keywords.add(keyword));
    }

    if (keywords.size > 0) {
      requirements.keywords = Array.from(keywords);
      hasValue = true;
    } else {
      requirements.keywords = [];
    }

    return hasValue ? requirements : undefined;
  }

  async create(userId: string, data: CreateContactDto) {
    const contactData = this.mapContactCreateDto(data);

    return this.prisma.contact.create({
      data: {
        ...contactData,
        user: {
          connect: { id: userId },
        },
      },
      include: {
        venueProfile: true,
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

    const result = await this.prisma.contact.createMany({
      data: rows,
      skipDuplicates: true,
    });

    return result;
  }

  async update(userId: string, id: string, data: UpdateContactDto) {
    await this.ensureOwnership(userId, id);

    const updateData = this.mapContactUpdateDto(data);

    return this.prisma.contact.update({
      where: { id },
      data: updateData,
      include: {
        venueProfile: true,
      },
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

    return result;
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

  private mapContactCreateDto(
    dto: CreateContactDto,
  ): Prisma.ContactCreateWithoutUserInput {
    const { venueProfile, ...rest } = dto;

    const data: Prisma.ContactCreateWithoutUserInput = {
      ...rest,
    };

    if (venueProfile) {
      data.venueProfile = {
        create: this.mapVenueProfileInput(venueProfile),
      };
    }

    return data;
  }

  private mapContactUpdateDto(
    dto: UpdateContactDto,
  ): Prisma.ContactUpdateInput {
    const { venueProfile, ...rest } = dto as UpdateContactDto & {
      venueProfile?: VenueProfileInputDto | null;
    };

    const data: Prisma.ContactUpdateInput = {
      ...rest,
    };

    if (venueProfile !== undefined) {
      if (venueProfile === null) {
        data.venueProfile = { delete: true };
      } else {
        data.venueProfile = {
          upsert: {
            create: this.mapVenueProfileInput(venueProfile),
            update: this.mapVenueProfileInput(venueProfile),
          },
        };
      }
    }

    return data;
  }

  private mapVenueProfileInput(
    input: VenueProfileInputDto,
  ): Prisma.VenueProfileCreateWithoutContactInput {
    const data: Prisma.VenueProfileCreateWithoutContactInput = {};

    const maxCapacity = this.toNumber(
      input.maxCapacity ?? input.seatingCapacity,
    );
    if (maxCapacity !== undefined) {
      data.maxCapacity = Math.round(maxCapacity);
    }

    if (Array.isArray(input.cateringOptions)) {
      data.cateringOptions = input.cateringOptions;
    }

    const venueType = this.toString(input.venueType);
    if (venueType) {
      data.venueType = venueType;
    }

    const parkingSpaces = this.toNumber(input.parkingSpaces);
    if (parkingSpaces !== undefined) {
      data.parkingSpaces = Math.round(parkingSpaces);
    }

    if (input.hasStage !== undefined) {
      data.hasStage = input.hasStage;
    }

    if (input.hasAvEquipment !== undefined) {
      data.hasAvEquipment = input.hasAvEquipment;
    }

    if (input.pricePerPerson !== undefined && input.pricePerPerson !== null) {
      data.pricePerPerson = new Prisma.Decimal(input.pricePerPerson);
    }

    const availableDate = this.toDate(input.availableDate);
    if (availableDate) {
      data.availableDate = availableDate;
    }

    const notes = this.toString(input.notes);
    if (notes !== undefined) {
      data.notes = notes;
    }

    if (input.amenities !== undefined) {
      data.amenities = input.amenities as Prisma.InputJsonValue;
    }

    return data;
  }

  private async decorateContacts(
    userId: string,
    contacts: ContactWithVenueProfile[],
    taskId?: string,
    providedRequirements?: MatchingRequirements,
  ): Promise<DecoratedContact[]> {
    if (contacts.length === 0) {
      return [];
    }

    if (!taskId && !providedRequirements) {
      return contacts.map((contact) => ({
        ...contact,
        matchScore: null,
        matchReasons: [],
      }));
    }

    let requirements = providedRequirements;
    if (!requirements && taskId) {
      requirements = await this.buildMatchingRequirements(userId, taskId);
    }

    if (!requirements) {
      return contacts.map((contact) => ({
        ...contact,
        matchScore: null,
        matchReasons: [],
      }));
    }

    const decorated = contacts.map<
      DecoratedContact & { originalIndex: number }
    >((contact, index) => {
      const { score, reasons } = this.computeMatchScore(contact, requirements);
      return {
        ...contact,
        matchScore: Number.isFinite(score) ? Number(score.toFixed(4)) : 0,
        matchReasons: reasons.slice(0, 5),
        originalIndex: index,
      };
    });

    decorated.sort((a, b) => {
      if (b.matchScore !== a.matchScore) {
        return (b.matchScore ?? 0) - (a.matchScore ?? 0);
      }
      return (a.originalIndex ?? 0) - (b.originalIndex ?? 0);
    });

    return decorated.map((item) => {
      const { originalIndex, ...rest } = item;
      void originalIndex;
      return rest;
    });
  }

  private async buildMatchingRequirements(
    userId: string,
    taskId: string,
  ): Promise<MatchingRequirements | undefined> {
    const task = await this.prisma.task.findFirst({
      where: { id: taskId },
      include: {
        event: {
          include: {
            owners: {
              where: { userId },
            },
          },
        },
        workflow: {
          include: {
            customFields: true,
          },
        },
        fieldValues: true,
      },
    });

    if (!task || !task.event) {
      throw new NotFoundException(`Task with ID ${taskId} not found`);
    }

    const ownsEvent = task.event.owners.some(
      (owner) => owner.userId === userId,
    );
    if (!ownsEvent) {
      throw new NotFoundException(`Task with ID ${taskId} not found`);
    }

    const fieldTypes = new Map<string, string>();
    task.workflow?.customFields?.forEach((field) =>
      fieldTypes.set(field.fieldName, field.fieldType),
    );

    const parsedFields: Record<string, unknown> = {};
    task.fieldValues.forEach((fieldValue) => {
      parsedFields[fieldValue.fieldName] = this.parseFieldValue(
        fieldValue.value,
        fieldTypes.get(fieldValue.fieldName),
      );
    });

    const seatingCapacity = this.toNumber(
      parsedFields['seatingCapacity'] ?? task.event.attendeeCount,
    );
    const cateringOptions = this.toStringArray(parsedFields['cateringOptions']);
    const venueType = this.toString(parsedFields['venueType']);
    const parkingSpaces = this.toNumber(parsedFields['parkingSpaces']);
    const hasStage = this.toBoolean(
      parsedFields['hasStage'] ?? parsedFields['hasStagePerformanceArea'],
    );
    const hasAvEquipment = this.toBoolean(
      parsedFields['hasAV'] ?? parsedFields['hasAvEquipment'],
    );
    const requestedPricePerPerson = this.toNumber(
      parsedFields['pricePerPerson'],
    );
    const availableDate = this.toDate(parsedFields['availableDate']);
    const budget = this.toNumber(task.budget);
    const attendeeCount = this.toNumber(task.event.attendeeCount);
    const budgetPerGuest =
      budget && attendeeCount ? budget / attendeeCount : undefined;

    const keywords = this.extractKeywords([
      task.additionalDetails,
      task.foodCateringPreferences,
      task.event?.details,
      parsedFields['notes'],
      task.workflow?.category,
      task.workflow?.name,
      task.type,
    ]);

    return {
      seatingCapacity,
      cateringOptions,
      venueType,
      parkingSpaces,
      hasStage,
      hasAvEquipment,
      requestedPricePerPerson,
      budgetPerGuest,
      availableDate,
      eventCity: this.toString(task.event.city),
      keywords,
    };
  }

  private parseFieldValue(value: string, fieldType?: string): unknown {
    if (value === null || value === undefined) {
      return undefined;
    }

    const raw = value.toString().trim();
    if (raw === '') {
      return undefined;
    }

    switch (fieldType) {
      case 'number':
        return this.toNumber(raw);
      case 'boolean':
        return this.toBoolean(raw);
      case 'multiselect':
        try {
          return JSON.parse(raw) as unknown;
        } catch {
          return raw
            .split(',')
            .map((item) => item.trim())
            .filter(Boolean);
        }
      case 'select':
      case 'text':
      case 'textarea':
      case 'email':
      case 'phone':
      case 'url':
        return raw;
      case 'date':
      case 'datetime':
        return this.toDate(raw);
      default:
        if (this.looksLikeJson(raw)) {
          try {
            return JSON.parse(raw) as unknown;
          } catch {
            return raw;
          }
        }
        return raw;
    }
  }

  private computeMatchScore(
    contact: ContactWithVenueProfile,
    requirements: MatchingRequirements,
  ) {
    const profile = contact.venueProfile;
    if (!profile) {
      return {
        score: 0,
        reasons: ['Venue profile data missing'],
      };
    }

    const weights = {
      seatingCapacity: 0.25,
      cateringOptions: 0.18,
      venueType: 0.12,
      parkingSpaces: 0.08,
      hasStage: 0.07,
      hasAvEquipment: 0.07,
      pricePerPerson: 0.1,
      availableDate: 0.05,
      location: 0.04,
      keywords: 0.04,
    } as const;

    let totalWeight = 0;
    let scoreSum = 0;
    const reasons: string[] = [];

    if (
      requirements.seatingCapacity !== undefined &&
      profile.maxCapacity !== null &&
      profile.maxCapacity !== undefined
    ) {
      const ratio = profile.maxCapacity / requirements.seatingCapacity;
      const capacityScore = ratio >= 1 ? 1 : Math.max(0, ratio);
      totalWeight += weights.seatingCapacity;
      scoreSum += capacityScore * weights.seatingCapacity;
      reasons.push(
        capacityScore >= 1
          ? `Supports ${profile.maxCapacity} guests (>= requirement)`
          : `Capacity ${profile.maxCapacity} of ${requirements.seatingCapacity} required`,
      );
    }

    if (
      requirements.cateringOptions &&
      requirements.cateringOptions.length > 0 &&
      profile.cateringOptions &&
      profile.cateringOptions.length > 0
    ) {
      const matches = requirements.cateringOptions.filter((option) =>
        profile.cateringOptions?.includes(option),
      );
      const ratio = matches.length / requirements.cateringOptions.length;
      totalWeight += weights.cateringOptions;
      scoreSum += ratio * weights.cateringOptions;
      if (matches.length > 0) {
        reasons.push(`Catering options: ${matches.join(', ')}`);
      }
    }

    if (requirements.venueType && profile.venueType) {
      const normalizedRequirement = requirements.venueType.toLowerCase();
      const normalizedVenue = profile.venueType.toLowerCase();
      const typeScore = normalizedVenue.includes(normalizedRequirement) ? 1 : 0;
      totalWeight += weights.venueType;
      scoreSum += typeScore * weights.venueType;
      if (typeScore === 1) {
        reasons.push(`Venue type matches (${profile.venueType})`);
      }
    }

    if (
      requirements.parkingSpaces !== undefined &&
      profile.parkingSpaces !== null &&
      profile.parkingSpaces !== undefined
    ) {
      const ratio = profile.parkingSpaces / requirements.parkingSpaces;
      const parkingScore = ratio >= 1 ? 1 : Math.max(0, ratio);
      totalWeight += weights.parkingSpaces;
      scoreSum += parkingScore * weights.parkingSpaces;
      reasons.push(
        parkingScore >= 1
          ? `Parking for ${profile.parkingSpaces} vehicles`
          : `Parking ${profile.parkingSpaces} of ${requirements.parkingSpaces} needed`,
      );
    }

    if (
      requirements.hasStage !== undefined &&
      profile.hasStage !== null &&
      profile.hasStage !== undefined
    ) {
      const stageScore = requirements.hasStage === profile.hasStage ? 1 : 0;
      totalWeight += weights.hasStage;
      scoreSum += stageScore * weights.hasStage;
      if (stageScore === 1 && requirements.hasStage) {
        reasons.push('Includes stage/performance area');
      }
    }

    if (
      requirements.hasAvEquipment !== undefined &&
      profile.hasAvEquipment !== null &&
      profile.hasAvEquipment !== undefined
    ) {
      const avScore =
        requirements.hasAvEquipment === profile.hasAvEquipment ? 1 : 0;
      totalWeight += weights.hasAvEquipment;
      scoreSum += avScore * weights.hasAvEquipment;
      if (avScore === 1 && requirements.hasAvEquipment) {
        reasons.push('Includes A/V equipment');
      }
    }

    const targetPrice =
      requirements.requestedPricePerPerson ?? requirements.budgetPerGuest;
    const profilePrice =
      profile.pricePerPerson !== null && profile.pricePerPerson !== undefined
        ? Number(profile.pricePerPerson)
        : undefined;

    if (targetPrice && profilePrice) {
      const diffRatio = Math.abs(profilePrice - targetPrice) / targetPrice;
      const priceScore = Math.max(0, 1 - Math.min(diffRatio, 1));
      totalWeight += weights.pricePerPerson;
      scoreSum += priceScore * weights.pricePerPerson;
      if (priceScore >= 0.8) {
        reasons.push(
          `Price per guest ~$${profilePrice.toFixed(2)} (target ~$${targetPrice.toFixed(2)})`,
        );
      }
    }

    if (requirements.availableDate && profile.availableDate) {
      const diffDays = this.differenceInDays(
        profile.availableDate,
        requirements.availableDate,
      );
      const dateScore =
        diffDays === 0 ? 1 : Math.max(0, 1 - Math.min(diffDays, 14) / 14);
      totalWeight += weights.availableDate;
      scoreSum += dateScore * weights.availableDate;
      reasons.push(
        diffDays === 0
          ? 'Available on requested date'
          : `Availability within ${diffDays} day(s) of request`,
      );
    }

    if (requirements.eventCity && contact.address) {
      const locationScore = contact.address
        .toLowerCase()
        .includes(requirements.eventCity.toLowerCase())
        ? 1
        : 0;
      totalWeight += weights.location;
      scoreSum += locationScore * weights.location;
      if (locationScore === 1) {
        reasons.push(`Located near ${requirements.eventCity}`);
      }
    }

    if (requirements.keywords.length > 0) {
      const haystack = [
        contact.name,
        contact.category,
        contact.address,
        contact.website,
        profile.notes,
        JSON.stringify(profile.amenities ?? {}),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      const matched = requirements.keywords.filter((keyword) =>
        haystack.includes(keyword),
      );

      totalWeight += weights.keywords;
      const keywordScore =
        requirements.keywords.length > 0
          ? matched.length / requirements.keywords.length
          : 0;
      scoreSum += keywordScore * weights.keywords;

      if (matched.length > 0) {
        reasons.push(`Matches keywords: ${matched.slice(0, 3).join(', ')}`);
      }
    }

    const normalizedScore =
      totalWeight > 0 ? Math.min(1, Math.max(0, scoreSum / totalWeight)) : 0;

    return {
      score: normalizedScore,
      reasons,
    };
  }

  private differenceInDays(dateA: Date, dateB: Date) {
    const millisPerDay = 1000 * 60 * 60 * 24;
    return Math.abs(
      Math.round((dateA.getTime() - dateB.getTime()) / millisPerDay),
    );
  }

  private toNumber(value: unknown): number | undefined {
    if (value === null || value === undefined) {
      return undefined;
    }

    if (typeof value === 'number') {
      return Number.isFinite(value) ? value : undefined;
    }

    if (typeof value === 'string') {
      const trimmed = value.trim();
      if (trimmed === '') {
        return undefined;
      }
      const parsed = Number(trimmed.replace(/[$,]/g, ''));
      return Number.isFinite(parsed) ? parsed : undefined;
    }

    if (value instanceof Prisma.Decimal) {
      return Number(value);
    }

    return undefined;
  }

  private toBoolean(value: unknown): boolean | undefined {
    if (value === null || value === undefined) {
      return undefined;
    }

    if (typeof value === 'boolean') {
      return value;
    }

    if (typeof value === 'string') {
      const normalized = value.trim().toLowerCase();
      if (['true', '1', 'yes', 'y'].includes(normalized)) {
        return true;
      }
      if (['false', '0', 'no', 'n'].includes(normalized)) {
        return false;
      }
    }

    if (typeof value === 'number') {
      return value !== 0;
    }

    return undefined;
  }

  private toString(value: unknown): string | undefined {
    if (value === null || value === undefined) {
      return undefined;
    }

    if (typeof value === 'string') {
      const trimmed = value.trim();
      return trimmed.length > 0 ? trimmed : undefined;
    }

    if (typeof value === 'number' || typeof value === 'boolean') {
      return String(value);
    }

    return undefined;
  }

  private toDate(value: unknown): Date | undefined {
    if (value === null || value === undefined) {
      return undefined;
    }

    if (value instanceof Date) {
      return Number.isNaN(value.getTime()) ? undefined : value;
    }

    if (typeof value === 'string') {
      const parsed = new Date(value);
      return Number.isNaN(parsed.getTime()) ? undefined : parsed;
    }

    return undefined;
  }

  private toStringArray(value: unknown): string[] | undefined {
    if (!value) {
      return undefined;
    }

    if (Array.isArray(value)) {
      const sanitized = value
        .map((item) => this.toString(item))
        .filter((item): item is string => !!item);
      return sanitized.length > 0 ? Array.from(new Set(sanitized)) : undefined;
    }

    if (typeof value === 'string') {
      if (this.looksLikeJson(value)) {
        try {
          const parsed = JSON.parse(value) as unknown;
          return this.toStringArray(parsed);
        } catch {
          // Fall through to comma-separated handling
        }
      }
      const parts = value
        .split(',')
        .map((part) => part.trim())
        .filter(Boolean);
      return parts.length > 0 ? Array.from(new Set(parts)) : undefined;
    }

    return undefined;
  }

  private extractKeywords(chunks: Array<unknown>) {
    const keywords = new Set<string>();

    chunks
      .filter((chunk): chunk is string => typeof chunk === 'string')
      .forEach((chunk) => {
        const sanitized = chunk
          .toLowerCase()
          .replace(/[^a-z0-9\s]/g, ' ')
          .split(/\s+/)
          .filter((word) => word.length > 3);

        sanitized.slice(0, 30).forEach((word) => keywords.add(word));
      });

    return Array.from(keywords).slice(0, 20);
  }

  private looksLikeJson(value: string) {
    const trimmed = value.trim();
    return (
      (trimmed.startsWith('{') && trimmed.endsWith('}')) ||
      (trimmed.startsWith('[') && trimmed.endsWith(']'))
    );
  }
}

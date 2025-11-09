import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Query,
  HttpCode,
  HttpStatus,
  UseGuards,
  Req,
} from '@nestjs/common';
import { ApiBearerAuth } from '@nestjs/swagger';
import { ContactsService } from './contacts.service';
import { CreateContactDto } from './dto/create-contact.dto';
import {
  CreateContactsBulkDto,
  DeleteContactsDto,
} from './dto/manage-contacts.dto';
import { UpdateContactDto } from './dto/update-contact.dto';
import { QueryContactsDto } from './dto/query-contacts.dto';
import { ContactMatchPreviewDto } from './dto/match-preview.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { Request } from 'express';

interface AuthenticatedRequest extends Request {
  user: {
    id: string;
    email: string;
  };
}

@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('contacts')
export class ContactsController {
  constructor(private readonly contactsService: ContactsService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  create(
    @Body() createContactDto: CreateContactDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.contactsService.create(req.user.id, createContactDto);
  }

  @Post('bulk')
  @HttpCode(HttpStatus.CREATED)
  createBulk(
    @Body() body: CreateContactsBulkDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.contactsService.createMany(req.user.id, body.contacts);
  }

  @Get()
  findAll(@Query() query: QueryContactsDto, @Req() req: AuthenticatedRequest) {
    const {
      category,
      contactType,
      search,
      skip,
      take,
      orderBy,
      orderDirection,
      minStars,
      taskId,
    } = query;

    // Handle search
    if (search) {
      return this.contactsService.search(req.user.id, search, taskId);
    }

    // Handle top rated
    if (minStars !== undefined) {
      return this.contactsService.getTopRated(
        req.user.id,
        minStars,
        take || 10,
        taskId,
      );
    }

    // Handle category filter
    if (category) {
      return this.contactsService.findByCategory(req.user.id, category, {
        skip,
        take,
        orderBy: orderBy ? { [orderBy]: orderDirection || 'asc' } : undefined,
        taskId,
      });
    }

    // Handle contact type filter
    if (contactType) {
      return this.contactsService.findByType(req.user.id, contactType, {
        skip,
        take,
        orderBy: orderBy ? { [orderBy]: orderDirection || 'asc' } : undefined,
        taskId,
      });
    }

    // Default: return all
    return this.contactsService.findAll(req.user.id, {
      skip,
      take,
      orderBy: orderBy
        ? { [orderBy]: orderDirection || 'asc' }
        : { name: 'asc' },
      taskId,
    });
  }

  @Get('stats')
  getStats(@Req() req: AuthenticatedRequest) {
    return this.contactsService.getStats(req.user.id);
  }

  @Get('categories')
  getCategories(@Req() req: AuthenticatedRequest) {
    return this.contactsService.getCategories(req.user.id);
  }

  @Get('types')
  getContactTypes(@Req() req: AuthenticatedRequest) {
    return this.contactsService.getContactTypes(req.user.id);
  }

  @Get(':id')
  findOne(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.contactsService.findOne(req.user.id, id);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() updateContactDto: UpdateContactDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.contactsService.update(req.user.id, id, updateContactDto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  delete(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.contactsService.delete(req.user.id, id);
  }

  @Delete()
  @HttpCode(HttpStatus.OK)
  deleteBulk(
    @Body() body: DeleteContactsDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.contactsService.deleteMany(req.user.id, body.ids);
  }

  @Post('match-preview')
  previewMatches(
    @Body() body: ContactMatchPreviewDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.contactsService.previewMatches(req.user.id, body);
  }
}

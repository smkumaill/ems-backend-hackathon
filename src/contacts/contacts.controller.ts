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
} from '@nestjs/common';
import { ContactsService } from './contacts.service';
import { CreateContactDto } from './dto/create-contact.dto';
import { UpdateContactDto } from './dto/update-contact.dto';
import { QueryContactsDto } from './dto/query-contacts.dto';

@Controller('contacts')
export class ContactsController {
  constructor(private readonly contactsService: ContactsService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  create(@Body() createContactDto: CreateContactDto) {
    return this.contactsService.create(createContactDto);
  }

  @Get()
  findAll(@Query() query: QueryContactsDto) {
    const { category, contactType, search, skip, take, orderBy, orderDirection, minStars } = query;

    // Handle search
    if (search) {
      return this.contactsService.search(search);
    }

    // Handle top rated
    if (minStars !== undefined) {
      return this.contactsService.getTopRated(minStars, take || 10);
    }

    // Handle category filter
    if (category) {
      return this.contactsService.findByCategory(category, {
        skip,
        take,
        orderBy: orderBy ? { [orderBy]: orderDirection || 'asc' } : undefined,
      });
    }

    // Handle contact type filter
    if (contactType) {
      return this.contactsService.findByType(contactType, {
        skip,
        take,
        orderBy: orderBy ? { [orderBy]: orderDirection || 'asc' } : undefined,
      });
    }

    // Default: return all
    return this.contactsService.findAll({
      skip,
      take,
      orderBy: orderBy ? { [orderBy]: orderDirection || 'asc' } : { name: 'asc' },
    });
  }

  @Get('stats')
  getStats() {
    return this.contactsService.getStats();
  }

  @Get('categories')
  getCategories() {
    return this.contactsService.getCategories();
  }

  @Get('types')
  getContactTypes() {
    return this.contactsService.getContactTypes();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.contactsService.findOne(id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() updateContactDto: UpdateContactDto) {
    return this.contactsService.update(id, updateContactDto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  delete(@Param('id') id: string) {
    return this.contactsService.delete(id);
  }
}

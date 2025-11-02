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
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiQuery,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { VendorsService } from './vendors.service';
import { CreateVendorDto } from './dto/create-vendor.dto';
import { UpdateVendorDto } from './dto/update-vendor.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { Request } from 'express';

interface AuthenticatedRequest extends Request {
  user: {
    id: string;
  };
}

@ApiTags('vendors')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('vendors')
export class VendorsController {
  constructor(private readonly vendorsService: VendorsService) {}

  @Post()
  @ApiOperation({ summary: 'Create a new vendor' })
  @ApiResponse({ status: 201, description: 'Vendor created successfully' })
  create(
    @Body() createVendorDto: CreateVendorDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.vendorsService.create(req.user.id, createVendorDto);
  }

  @Get()
  @ApiOperation({ summary: 'Get all vendors' })
  @ApiQuery({ name: 'type', required: false, enum: ['vendor', 'personal'] })
  @ApiQuery({ name: 'category', required: false })
  @ApiResponse({ status: 200, description: 'Return all vendors' })
  findAll(
    @Query('type') type: string | undefined,
    @Query('category') category: string | undefined,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.vendorsService.findAll(req.user.id, type, category);
  }

  @Get('search')
  @ApiOperation({ summary: 'Search vendors' })
  @ApiQuery({ name: 'q', required: true })
  @ApiResponse({ status: 200, description: 'Return search results' })
  search(@Query('q') query: string, @Req() req: AuthenticatedRequest) {
    return this.vendorsService.search(req.user.id, query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get vendor by ID' })
  @ApiResponse({ status: 200, description: 'Return vendor' })
  @ApiResponse({ status: 404, description: 'Vendor not found' })
  findOne(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.vendorsService.findOne(req.user.id, id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update vendor' })
  @ApiResponse({ status: 200, description: 'Vendor updated successfully' })
  @ApiResponse({ status: 404, description: 'Vendor not found' })
  update(
    @Param('id') id: string,
    @Body() updateVendorDto: UpdateVendorDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.vendorsService.update(req.user.id, id, updateVendorDto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete vendor' })
  @ApiResponse({ status: 204, description: 'Vendor deleted successfully' })
  @ApiResponse({ status: 404, description: 'Vendor not found' })
  remove(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.vendorsService.remove(req.user.id, id);
  }
}

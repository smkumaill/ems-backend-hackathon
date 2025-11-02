import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  HttpCode,
  HttpStatus,
  Logger,
  UseGuards,
  Req,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { EventsService } from './events.service';
import { CreateEventDto } from './dto/create-event.dto';
import { UpdateEventDto } from './dto/update-event.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { Request } from 'express';

interface AuthenticatedRequest extends Request {
  user: {
    id: string;
    email: string;
    name?: string | null;
    roles?: string[];
  };
}

@ApiTags('events')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('events')
export class EventsController {
  private readonly logger = new Logger(EventsController.name);

  constructor(private readonly eventsService: EventsService) {}

  @Post()
  @ApiOperation({ summary: 'Create a new event' })
  @ApiResponse({ status: 201, description: 'Event created successfully' })
  create(
    @Body() createEventDto: CreateEventDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.eventsService.create(req.user.id, createEventDto);
  }

  @Get()
  @ApiOperation({ summary: 'Get all events' })
  @ApiResponse({ status: 200, description: 'Return all events' })
  findAll(@Req() req: AuthenticatedRequest) {
    return this.eventsService.findAll(req.user.id);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get event by ID' })
  @ApiResponse({ status: 200, description: 'Return event' })
  @ApiResponse({ status: 404, description: 'Event not found' })
  findOne(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.eventsService.findOne(req.user.id, id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update event' })
  @ApiResponse({ status: 200, description: 'Event updated successfully' })
  @ApiResponse({ status: 404, description: 'Event not found' })
  update(
    @Param('id') id: string,
    @Body() updateEventDto: UpdateEventDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.eventsService.update(req.user.id, id, updateEventDto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete event' })
  @ApiResponse({ status: 204, description: 'Event deleted successfully' })
  @ApiResponse({ status: 404, description: 'Event not found' })
  remove(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.eventsService.remove(req.user.id, id);
  }

  @Post(':id/tasks')
  @ApiOperation({ summary: 'Add task to event' })
  @ApiResponse({ status: 201, description: 'Task added successfully' })
  @ApiResponse({ status: 404, description: 'Event not found' })
  addTask(
    @Param('id') id: string,
    @Body() taskData: any,
    @Req() req: AuthenticatedRequest,
  ) {
    this.logger.log('=== ADD TASK TO EVENT ENDPOINT CALLED ===');
    this.logger.log(`Event ID: ${id}`);
    this.logger.log('Task data received from frontend:');
    this.logger.log(JSON.stringify(taskData, null, 2));
    this.logger.log('=========================================');

    return this.eventsService.addTask(req.user.id, id, taskData);
  }
}

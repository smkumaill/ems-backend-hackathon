import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { FeedbackService } from './feedback.service';
import { CreateFeedbackDto } from './dto/create-feedback.dto';
import { QueryFeedbackDto } from './dto/query-feedback.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

interface AuthenticatedRequest extends Request {
  user: {
    id: string;
    email: string;
    organizationId?: string | null;
  };
}

@ApiTags('feedback')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('feedback')
export class FeedbackController {
  constructor(private readonly feedbackService: FeedbackService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  create(
    @Body() createFeedbackDto: CreateFeedbackDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.feedbackService.createForUser(
      req.user.id,
      req.user.organizationId ?? null,
      createFeedbackDto,
    );
  }

  @Get()
  findAllForOrganization(
    @Req() req: AuthenticatedRequest,
    @Query() query: QueryFeedbackDto,
  ) {
    const organizationId = req.user.organizationId;

    if (!organizationId) {
      throw new BadRequestException(
        'Organization context is required to view feedback.',
      );
    }

    return this.feedbackService.findForOrganization(organizationId, query);
  }

  @Get('mine')
  findMyFeedback(@Req() req: AuthenticatedRequest) {
    return this.feedbackService.findForUser(req.user.id);
  }
}

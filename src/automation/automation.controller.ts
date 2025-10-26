import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { AutomationService } from './automation.service';
import {
  CreateCommunicationStageDto,
  EvaluateTaskCommunicationDto,
  UpdateCommunicationStageDto,
} from './dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '@prisma/client';

@ApiTags('automation')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('automation')
export class AutomationController {
  constructor(private readonly automationService: AutomationService) {}

  @Post('workflows/:workflowId/stages')
  @Roles(UserRole.OWNER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Create a communication stage for a workflow' })
  @ApiResponse({
    status: 201,
    description: 'Communication stage created successfully',
  })
  createStage(
    @Param('workflowId') workflowId: string,
    @Body() dto: CreateCommunicationStageDto,
  ) {
    return this.automationService.createCommunicationStage(workflowId, dto);
  }

  @Get('workflows/:workflowId/stages')
  @ApiOperation({ summary: 'List communication stages for a workflow' })
  @ApiResponse({
    status: 200,
    description: 'List of communication stages',
  })
  listStages(@Param('workflowId') workflowId: string) {
    return this.automationService.listCommunicationStages(workflowId);
  }

  @Patch('stages/:stageId')
  @Roles(UserRole.OWNER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Update a communication stage' })
  @ApiResponse({ status: 200, description: 'Communication stage updated' })
  updateStage(
    @Param('stageId') stageId: string,
    @Body() dto: UpdateCommunicationStageDto,
  ) {
    return this.automationService.updateCommunicationStage(stageId, dto);
  }

  @Delete('stages/:stageId')
  @Roles(UserRole.OWNER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Delete a communication stage' })
  @ApiResponse({ status: 204, description: 'Communication stage deleted' })
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteStage(@Param('stageId') stageId: string) {
    await this.automationService.deleteCommunicationStage(stageId);
  }

  @Post('tasks/:taskId/evaluate')
  @ApiOperation({
    summary:
      'Evaluate the latest email for a task and determine the communication stage',
  })
  @ApiResponse({
    status: 200,
    description: 'Stage evaluation result',
  })
  evaluateTaskCommunication(
    @Param('taskId') taskId: string,
    @Body() dto: EvaluateTaskCommunicationDto,
  ) {
    return this.automationService.evaluateTaskCommunication(taskId, dto);
  }
}

import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
  HttpCode,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { WorkflowsService } from './workflows.service';
import { CreateWorkflowDto } from './dto/create-workflow.dto';
import { UpdateWorkflowDto } from './dto/update-workflow.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '@prisma/client';

@ApiTags('workflows')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('workflows')
export class WorkflowsController {
  private readonly logger = new Logger(WorkflowsController.name);

  constructor(private readonly workflowsService: WorkflowsService) {}

  @Post()
  @Roles(UserRole.OWNER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Create a new workflow' })
  @ApiResponse({ status: 201, description: 'Workflow created successfully' })
  @HttpCode(HttpStatus.CREATED)
  async create(@Body() createWorkflowDto: CreateWorkflowDto) {
    this.logger.log(`Creating workflow: ${createWorkflowDto.name}`);
    return this.workflowsService.create(createWorkflowDto);
  }

  @Get()
  @ApiOperation({ summary: 'Get all workflows' })
  @ApiResponse({ status: 200, description: 'Returns all workflows' })
  findAll() {
    return this.workflowsService.findAll();
  }

  @Get('category/:category')
  @ApiOperation({ summary: 'Get workflows by category' })
  @ApiResponse({
    status: 200,
    description: 'Returns workflows in the specified category',
  })
  findByCategory(@Param('category') category: string) {
    return this.workflowsService.findByCategory(category);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a workflow by ID' })
  @ApiResponse({ status: 200, description: 'Returns the workflow' })
  @ApiResponse({ status: 404, description: 'Workflow not found' })
  findOne(@Param('id') id: string) {
    return this.workflowsService.findOne(id);
  }

  @Patch(':id')
  @Roles(UserRole.OWNER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Update a workflow' })
  @ApiResponse({ status: 200, description: 'Workflow updated successfully' })
  @ApiResponse({ status: 404, description: 'Workflow not found' })
  update(
    @Param('id') id: string,
    @Body() updateWorkflowDto: UpdateWorkflowDto,
  ) {
    return this.workflowsService.update(id, updateWorkflowDto);
  }

  @Delete(':id')
  @Roles(UserRole.OWNER, UserRole.ADMIN)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete a workflow' })
  @ApiResponse({ status: 204, description: 'Workflow deleted successfully' })
  @ApiResponse({ status: 404, description: 'Workflow not found' })
  remove(@Param('id') id: string) {
    return this.workflowsService.remove(id);
  }

  @Post(':workflowId/tasks/:taskId')
  @ApiOperation({ summary: 'Assign a task to a workflow' })
  @ApiResponse({ status: 200, description: 'Task assigned to workflow' })
  @ApiResponse({ status: 404, description: 'Workflow or task not found' })
  assignTask(
    @Param('workflowId') workflowId: string,
    @Param('taskId') taskId: string,
  ) {
    this.logger.log(`Assigning task ${taskId} to workflow ${workflowId}`);
    return this.workflowsService.assignTaskToWorkflow(taskId, workflowId);
  }

  @Post('tasks/:taskId/next-stage')
  @ApiOperation({ summary: 'Move a task to the next workflow stage' })
  @ApiResponse({ status: 200, description: 'Task moved to next stage' })
  @ApiResponse({
    status: 404,
    description: 'Task not found or not in workflow',
  })
  moveToNextStage(@Param('taskId') taskId: string) {
    this.logger.log(`Moving task ${taskId} to next stage`);
    return this.workflowsService.moveTaskToNextStage(taskId);
  }

  @Post('tasks/:taskId/stages/:stageId')
  @ApiOperation({ summary: 'Move a task to a specific workflow stage' })
  @ApiResponse({ status: 200, description: 'Task moved to specified stage' })
  @ApiResponse({ status: 404, description: 'Task or stage not found' })
  moveToStage(
    @Param('taskId') taskId: string,
    @Param('stageId') stageId: string,
  ) {
    this.logger.log(`Moving task ${taskId} to stage ${stageId}`);
    return this.workflowsService.moveTaskToStage(taskId, stageId);
  }

  @Get('stages/:stageId/tasks')
  @ApiOperation({ summary: 'Get all tasks in a specific workflow stage' })
  @ApiResponse({
    status: 200,
    description: 'Returns all tasks in the specified stage',
  })
  getTasksInStage(@Param('stageId') stageId: string) {
    return this.workflowsService.getTasksInStage(stageId);
  }
}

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
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { TasksService } from './tasks.service';
import { CreateTaskDto } from './dto/create-task.dto';
import { UpdateTaskDto } from './dto/update-task.dto';

@ApiTags('tasks')
@Controller('tasks')
export class TasksController {
  private readonly logger = new Logger(TasksController.name);

  constructor(private readonly tasksService: TasksService) {}

  @Post()
  @ApiOperation({ summary: 'Create a new task' })
  @ApiResponse({ status: 201, description: 'Task created successfully' })
  create(@Body() createTaskDto: CreateTaskDto) {
    this.logger.log('=== TASK CREATION ENDPOINT CALLED ===');
    this.logger.log('Request body received from frontend:');
    this.logger.log(JSON.stringify(createTaskDto, null, 2));
    this.logger.log('======================================');

    return this.tasksService.create(createTaskDto);
  }

  @Get()
  @ApiOperation({ summary: 'Get all tasks' })
  @ApiResponse({ status: 200, description: 'Return all tasks' })
  findAll() {
    return this.tasksService.findAll();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get task by ID' })
  @ApiResponse({ status: 200, description: 'Return task with subtasks' })
  @ApiResponse({ status: 404, description: 'Task not found' })
  findOne(@Param('id') id: string) {
    return this.tasksService.findOne(id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update task' })
  @ApiResponse({ status: 200, description: 'Task updated successfully' })
  @ApiResponse({ status: 404, description: 'Task not found' })
  update(@Param('id') id: string, @Body() updateTaskDto: UpdateTaskDto) {
    return this.tasksService.update(id, updateTaskDto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete task' })
  @ApiResponse({ status: 204, description: 'Task deleted successfully' })
  @ApiResponse({ status: 404, description: 'Task not found' })
  remove(@Param('id') id: string) {
    return this.tasksService.remove(id);
  }

  @Post(':id/subtasks')
  @ApiOperation({ summary: 'Add subtask to task' })
  @ApiResponse({ status: 201, description: 'Subtask added successfully' })
  @ApiResponse({ status: 404, description: 'Task not found' })
  addSubtask(@Param('id') id: string, @Body() subtaskData: any) {
    return this.tasksService.addSubtask(id, subtaskData);
  }

  @Post(':id/stage/next')
  @ApiOperation({ summary: 'Move task to next stage in workflow' })
  @ApiResponse({
    status: 200,
    description: 'Task moved to next stage successfully',
  })
  @ApiResponse({ status: 404, description: 'Task or next stage not found' })
  moveToNextStage(@Param('id') id: string, @Body() body: { notes?: string }) {
    this.logger.log(`Moving task ${id} to next stage`);
    return this.tasksService.moveToNextStage(id, body.notes);
  }

  @Post(':id/stage/:stageId')
  @ApiOperation({ summary: 'Move task to specific stage' })
  @ApiResponse({ status: 200, description: 'Task moved to stage successfully' })
  @ApiResponse({ status: 404, description: 'Task or stage not found' })
  moveToStage(
    @Param('id') id: string,
    @Param('stageId') stageId: string,
    @Body() body: { notes?: string },
  ) {
    this.logger.log(`Moving task ${id} to stage ${stageId}`);
    return this.tasksService.moveToStage(id, stageId, body.notes);
  }

  @Get(':id/stage-history')
  @ApiOperation({ summary: 'Get stage history for a task' })
  @ApiResponse({ status: 200, description: 'Returns stage history' })
  @ApiResponse({ status: 404, description: 'Task not found' })
  getStageHistory(@Param('id') id: string) {
    return this.tasksService.getStageHistory(id);
  }

  @Get(':id/emails-by-contact')
  @ApiOperation({
    summary:
      'Get all emails for this task grouped by contact (includes drafts)',
  })
  @ApiResponse({
    status: 200,
    description: 'Returns emails grouped by contact',
  })
  @ApiResponse({ status: 404, description: 'Task not found' })
  getEmailsByContact(@Param('id') id: string) {
    return this.tasksService.getEmailsGroupedByContact(id);
  }
}

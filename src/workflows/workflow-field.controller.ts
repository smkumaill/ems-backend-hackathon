import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  UseGuards,
  Logger,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiParam,
} from '@nestjs/swagger';
import { WorkflowFieldService } from './workflow-field.service';
import {
  CreateWorkflowFieldDto,
  UpdateWorkflowFieldDto,
  SetTaskFieldValueDto,
  BulkSetTaskFieldValuesDto,
} from './dto/workflow-field.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

@ApiTags('workflow-fields')
@Controller('workflow-fields')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class WorkflowFieldController {
  private readonly logger = new Logger(WorkflowFieldController.name);

  constructor(private readonly workflowFieldService: WorkflowFieldService) {}

  /**
   * Create a custom field for a workflow
   */
  @Post('workflows/:workflowId/fields')
  @ApiOperation({ summary: 'Create a custom field for a workflow' })
  @ApiParam({ name: 'workflowId', description: 'Workflow ID' })
  @ApiResponse({ status: 201, description: 'Field created successfully' })
  async createField(
    @Param('workflowId') workflowId: string,
    @Body() dto: CreateWorkflowFieldDto,
  ) {
    return this.workflowFieldService.createWorkflowField(workflowId, dto);
  }

  /**
   * Get all fields for a workflow
   */
  @Get('workflows/:workflowId/fields')
  @ApiOperation({ summary: 'Get all custom fields for a workflow' })
  @ApiParam({ name: 'workflowId', description: 'Workflow ID' })
  @ApiResponse({ status: 200, description: 'Returns workflow fields' })
  async getWorkflowFields(@Param('workflowId') workflowId: string) {
    return this.workflowFieldService.getWorkflowFields(workflowId);
  }

  /**
   * Get a specific field
   */
  @Get('fields/:fieldId')
  @ApiOperation({ summary: 'Get a specific workflow field' })
  @ApiParam({ name: 'fieldId', description: 'Field ID' })
  @ApiResponse({ status: 200, description: 'Returns field details' })
  async getField(@Param('fieldId') fieldId: string) {
    return this.workflowFieldService.getWorkflowField(fieldId);
  }

  /**
   * Update a workflow field
   */
  @Put('fields/:fieldId')
  @ApiOperation({ summary: 'Update a workflow field' })
  @ApiParam({ name: 'fieldId', description: 'Field ID' })
  @ApiResponse({ status: 200, description: 'Field updated successfully' })
  async updateField(
    @Param('fieldId') fieldId: string,
    @Body() dto: UpdateWorkflowFieldDto,
  ) {
    return this.workflowFieldService.updateWorkflowField(fieldId, dto);
  }

  /**
   * Delete a workflow field
   */
  @Delete('fields/:fieldId')
  @ApiOperation({ summary: 'Delete a workflow field' })
  @ApiParam({ name: 'fieldId', description: 'Field ID' })
  @ApiResponse({ status: 200, description: 'Field deleted successfully' })
  async deleteField(@Param('fieldId') fieldId: string) {
    return this.workflowFieldService.deleteWorkflowField(fieldId);
  }

  /**
   * Set a field value for a task
   */
  @Post('tasks/:taskId/field-values')
  @ApiOperation({ summary: 'Set a field value for a task' })
  @ApiParam({ name: 'taskId', description: 'Task ID' })
  @ApiResponse({ status: 200, description: 'Field value set successfully' })
  async setTaskFieldValue(
    @Param('taskId') taskId: string,
    @Body() dto: SetTaskFieldValueDto,
  ) {
    return this.workflowFieldService.setTaskFieldValue(taskId, dto);
  }

  /**
   * Set multiple field values at once
   */
  @Post('tasks/:taskId/field-values/bulk')
  @ApiOperation({ summary: 'Set multiple field values for a task' })
  @ApiParam({ name: 'taskId', description: 'Task ID' })
  @ApiResponse({ status: 200, description: 'Field values set successfully' })
  async bulkSetTaskFieldValues(
    @Param('taskId') taskId: string,
    @Body() dto: BulkSetTaskFieldValuesDto,
  ) {
    return this.workflowFieldService.bulkSetTaskFieldValues(taskId, dto);
  }

  /**
   * Get all field values for a task
   */
  @Get('tasks/:taskId/field-values')
  @ApiOperation({ summary: 'Get all field values for a task' })
  @ApiParam({ name: 'taskId', description: 'Task ID' })
  @ApiResponse({ status: 200, description: 'Returns task field values' })
  async getTaskFieldValues(@Param('taskId') taskId: string) {
    return this.workflowFieldService.getTaskFieldValues(taskId);
  }

  /**
   * Get task with formatted field values
   */
  @Get('tasks/:taskId/with-fields')
  @ApiOperation({ summary: 'Get task with all field values formatted' })
  @ApiParam({ name: 'taskId', description: 'Task ID' })
  @ApiResponse({ status: 200, description: 'Returns task with field values' })
  async getTaskWithFields(@Param('taskId') taskId: string) {
    return this.workflowFieldService.getTaskWithFieldValues(taskId);
  }

  /**
   * Delete a field value
   */
  @Delete('tasks/:taskId/field-values/:fieldName')
  @ApiOperation({ summary: 'Delete a field value from a task' })
  @ApiParam({ name: 'taskId', description: 'Task ID' })
  @ApiParam({ name: 'fieldName', description: 'Field name' })
  @ApiResponse({ status: 200, description: 'Field value deleted successfully' })
  async deleteTaskFieldValue(
    @Param('taskId') taskId: string,
    @Param('fieldName') fieldName: string,
  ) {
    return this.workflowFieldService.deleteTaskFieldValue(taskId, fieldName);
  }
}

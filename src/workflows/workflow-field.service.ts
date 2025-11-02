import {
  Injectable,
  Logger,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateWorkflowFieldDto,
  UpdateWorkflowFieldDto,
  SetTaskFieldValueDto,
  BulkSetTaskFieldValuesDto,
  FieldType,
} from './dto/workflow-field.dto';

@Injectable()
export class WorkflowFieldService {
  private readonly logger = new Logger(WorkflowFieldService.name);

  constructor(private prisma: PrismaService) {}

  /**
   * Create a custom field for a workflow
   */
  async createWorkflowField(workflowId: string, dto: CreateWorkflowFieldDto) {
    this.logger.log(
      `Creating workflow field: ${dto.fieldName} for workflow: ${workflowId}`,
    );

    // Verify workflow exists
    const workflow = await this.prisma.workflow.findUnique({
      where: { id: workflowId },
    });

    if (!workflow) {
      throw new NotFoundException(`Workflow with ID ${workflowId} not found`);
    }

    // Check if field with this name already exists
    const existing = await this.prisma.workflowField.findUnique({
      where: {
        workflowId_fieldName: {
          workflowId,
          fieldName: dto.fieldName,
        },
      },
    });

    if (existing) {
      throw new BadRequestException(
        `Field with name ${dto.fieldName} already exists for this workflow`,
      );
    }

    // Create the field
    return await this.prisma.workflowField.create({
      data: {
        workflowId,
        fieldName: dto.fieldName,
        fieldLabel: dto.fieldLabel,
        fieldType: dto.fieldType,
        isRequired: dto.isRequired ?? false,
        defaultValue: dto.defaultValue,
        options: dto.options as any,
        validation: dto.validation as any,
        helpText: dto.helpText,
        order: dto.order,
      },
    });
  }

  /**
   * Get all fields for a workflow
   */
  async getWorkflowFields(workflowId: string) {
    return await this.prisma.workflowField.findMany({
      where: { workflowId },
      orderBy: { order: 'asc' },
    });
  }

  /**
   * Get a specific field
   */
  async getWorkflowField(fieldId: string) {
    const field = await this.prisma.workflowField.findUnique({
      where: { id: fieldId },
    });

    if (!field) {
      throw new NotFoundException(`Field with ID ${fieldId} not found`);
    }

    return field;
  }

  /**
   * Update a workflow field
   */
  async updateWorkflowField(fieldId: string, dto: UpdateWorkflowFieldDto) {
    this.logger.log(`Updating workflow field: ${fieldId}`);

    const field = await this.getWorkflowField(fieldId);

    return await this.prisma.workflowField.update({
      where: { id: fieldId },
      data: {
        ...(dto.fieldLabel && { fieldLabel: dto.fieldLabel }),
        ...(dto.fieldType && { fieldType: dto.fieldType }),
        ...(dto.isRequired !== undefined && { isRequired: dto.isRequired }),
        ...(dto.defaultValue !== undefined && {
          defaultValue: dto.defaultValue,
        }),
        ...(dto.options && { options: dto.options as any }),
        ...(dto.validation && { validation: dto.validation as any }),
        ...(dto.helpText !== undefined && { helpText: dto.helpText }),
        ...(dto.order !== undefined && { order: dto.order }),
      },
    });
  }

  /**
   * Delete a workflow field
   */
  async deleteWorkflowField(fieldId: string) {
    this.logger.log(`Deleting workflow field: ${fieldId}`);

    const field = await this.getWorkflowField(fieldId);

    // Delete all task field values for this field first
    await this.prisma.taskFieldValue.deleteMany({
      where: { fieldName: field.fieldName },
    });

    await this.prisma.workflowField.delete({
      where: { id: fieldId },
    });

    return { success: true, message: 'Field deleted successfully' };
  }

  /**
   * Set a field value for a task
   */
  async setTaskFieldValue(taskId: string, dto: SetTaskFieldValueDto) {
    this.logger.log(
      `Setting field value for task ${taskId}: ${dto.fieldName} = ${dto.value}`,
    );

    // Verify task exists
    const task = await this.prisma.task.findUnique({
      where: { id: taskId },
      include: { workflow: { include: { customFields: true } } },
    });

    if (!task) {
      throw new NotFoundException(`Task with ID ${taskId} not found`);
    }

    if (!task.workflowId) {
      throw new BadRequestException(
        'Task must have a workflow to set field values',
      );
    }

    // Verify field exists in workflow
    const field = task.workflow?.customFields.find(
      (f) => f.fieldName === dto.fieldName,
    );
    if (!field) {
      throw new BadRequestException(
        `Field ${dto.fieldName} does not exist in workflow`,
      );
    }

    // Validate the value
    this.validateFieldValue(field, dto.value);

    // Upsert the field value
    return await this.prisma.taskFieldValue.upsert({
      where: {
        taskId_fieldName: {
          taskId,
          fieldName: dto.fieldName,
        },
      },
      create: {
        taskId,
        fieldName: dto.fieldName,
        value: dto.value,
      },
      update: {
        value: dto.value,
      },
    });
  }

  /**
   * Set multiple field values at once
   */
  async bulkSetTaskFieldValues(taskId: string, dto: BulkSetTaskFieldValuesDto) {
    this.logger.log(`Bulk setting field values for task ${taskId}`);

    const results: any[] = [];
    for (const [fieldName, value] of Object.entries(dto.fieldValues)) {
      const result = await this.setTaskFieldValue(taskId, { fieldName, value });
      results.push(result);
    }

    return results;
  }

  /**
   * Get all field values for a task
   */
  async getTaskFieldValues(taskId: string) {
    return await this.prisma.taskFieldValue.findMany({
      where: { taskId },
    });
  }

  /**
   * Get task with field values formatted nicely
   */
  async getTaskWithFieldValues(taskId: string) {
    const task = await this.prisma.task.findUnique({
      where: { id: taskId },
      include: {
        workflow: {
          include: { customFields: true },
        },
        fieldValues: true,
      },
    });

    if (!task) {
      throw new NotFoundException(`Task with ID ${taskId} not found`);
    }

    // Format field values with their definitions
    const formattedFields =
      task.workflow?.customFields.map((field) => {
        const value = task.fieldValues.find(
          (fv) => fv.fieldName === field.fieldName,
        );
        return {
          ...field,
          value: value?.value || field.defaultValue || null,
          parsedValue: this.parseFieldValue(
            field.fieldType,
            value?.value || field.defaultValue,
          ),
        };
      }) || [];

    return {
      ...task,
      formattedFields,
    };
  }

  /**
   * Validate field value based on field type and validation rules
   */
  private validateFieldValue(field: any, value: string) {
    const { fieldType, validation, isRequired } = field;

    // Check required
    if (isRequired && (!value || value.trim() === '')) {
      throw new BadRequestException(`Field ${field.fieldName} is required`);
    }

    if (!value) return; // Skip validation for empty optional fields

    // Type-specific validation
    switch (fieldType) {
      case FieldType.NUMBER:
        const num = parseFloat(value);
        if (isNaN(num)) {
          throw new BadRequestException(
            `Field ${field.fieldName} must be a number`,
          );
        }
        if (validation?.min !== undefined && num < validation.min) {
          throw new BadRequestException(
            `Field ${field.fieldName} must be at least ${validation.min}`,
          );
        }
        if (validation?.max !== undefined && num > validation.max) {
          throw new BadRequestException(
            `Field ${field.fieldName} must be at most ${validation.max}`,
          );
        }
        break;

      case FieldType.EMAIL:
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(value)) {
          throw new BadRequestException(
            `Field ${field.fieldName} must be a valid email`,
          );
        }
        break;

      case FieldType.URL:
        try {
          new URL(value);
        } catch {
          throw new BadRequestException(
            `Field ${field.fieldName} must be a valid URL`,
          );
        }
        break;

      case FieldType.DATE:
      case FieldType.DATETIME:
        const date = new Date(value);
        if (isNaN(date.getTime())) {
          throw new BadRequestException(
            `Field ${field.fieldName} must be a valid date`,
          );
        }
        break;

      case FieldType.SELECT:
        if (field.options && !field.options.includes(value)) {
          throw new BadRequestException(
            `Field ${field.fieldName} must be one of: ${field.options.join(', ')}`,
          );
        }
        break;

      case FieldType.MULTISELECT:
        try {
          const values = JSON.parse(value);
          if (!Array.isArray(values)) {
            throw new Error('Must be an array');
          }
          if (field.options) {
            const invalidValues = values.filter(
              (v: string) => !field.options.includes(v),
            );
            if (invalidValues.length > 0) {
              throw new BadRequestException(
                `Invalid values for ${field.fieldName}: ${invalidValues.join(', ')}`,
              );
            }
          }
        } catch (error) {
          throw new BadRequestException(
            `Field ${field.fieldName} must be a valid JSON array`,
          );
        }
        break;
    }
  }

  /**
   * Parse field value based on type
   */
  private parseFieldValue(fieldType: string, value: string | null | undefined) {
    if (!value) return null;

    try {
      switch (fieldType) {
        case FieldType.NUMBER:
          return parseFloat(value);
        case FieldType.BOOLEAN:
          return value === 'true' || value === '1';
        case FieldType.MULTISELECT:
          return JSON.parse(value);
        case FieldType.DATE:
        case FieldType.DATETIME:
          return new Date(value);
        default:
          return value;
      }
    } catch {
      return value; // Return as-is if parsing fails
    }
  }

  /**
   * Delete a field value
   */
  async deleteTaskFieldValue(taskId: string, fieldName: string) {
    await this.prisma.taskFieldValue.deleteMany({
      where: { taskId, fieldName },
    });

    return { success: true, message: 'Field value deleted' };
  }
}

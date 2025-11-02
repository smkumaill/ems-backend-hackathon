import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Query,
  Logger,
  Req,
} from '@nestjs/common';
import type { Request } from 'express';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiQuery,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { EmailEngineService } from './email-engine.service';
import { EmailWorkflowService } from './email-workflow.service';
import { CreateWorkflowDto } from './dto/create-workflow.dto';
import { GenerateEmailDto } from './dto/generate-email.dto';
import { SendEmailDto } from './dto/send-email.dto';
import { RecordReplyDto } from './dto/record-reply.dto';
import { GenerateTemplateDto } from './dto/generate-template.dto';
import { SendPersonalizedEmailDto } from './dto/send-personalized-email.dto';
import { SendBulkEmailsDto } from './dto/send-bulk-emails.dto';

@ApiTags('email-engine')
@Controller('email-engine')
export class EmailEngineController {
  private readonly logger = new Logger(EmailEngineController.name);

  constructor(
    private readonly emailEngineService: EmailEngineService,
    private readonly emailWorkflowService: EmailWorkflowService,
  ) {}

  // Workflow endpoints
  @Post('workflows')
  @ApiOperation({ summary: 'Create a new email workflow' })
  @ApiResponse({ status: 201, description: 'Workflow created successfully' })
  createWorkflow(@Body() createWorkflowDto: CreateWorkflowDto) {
    return this.emailWorkflowService.createWorkflow(createWorkflowDto);
  }

  @Get('workflows')
  @ApiOperation({ summary: 'Get all workflows' })
  @ApiResponse({ status: 200, description: 'Return all workflows' })
  findAllWorkflows() {
    return this.emailWorkflowService.findAll();
  }

  @Get('workflows/:id')
  @ApiOperation({ summary: 'Get a specific workflow' })
  @ApiResponse({ status: 200, description: 'Return the workflow' })
  @ApiResponse({ status: 404, description: 'Workflow not found' })
  findOneWorkflow(@Param('id') id: string) {
    return this.emailWorkflowService.findOne(id);
  }

  @Patch('workflows/:id/status')
  @ApiOperation({ summary: 'Update workflow status' })
  @ApiResponse({ status: 200, description: 'Workflow status updated' })
  updateWorkflowStatus(
    @Param('id') id: string,
    @Body('status') status: string,
  ) {
    return this.emailWorkflowService.updateStatus(id, status);
  }

  @Delete('workflows/:id')
  @ApiOperation({ summary: 'Delete a workflow' })
  @ApiResponse({ status: 200, description: 'Workflow deleted' })
  deleteWorkflow(@Param('id') id: string) {
    return this.emailWorkflowService.delete(id);
  }

  @Get('workflows/event/:eventId')
  @ApiOperation({ summary: 'Get workflows by event' })
  @ApiResponse({ status: 200, description: 'Return workflows for event' })
  getWorkflowsByEvent(@Param('eventId') eventId: string) {
    return this.emailWorkflowService.getWorkflowsByEvent(eventId);
  }

  @Get('workflows/task/:taskId')
  @ApiOperation({ summary: 'Get workflows by task' })
  @ApiResponse({ status: 200, description: 'Return workflows for task' })
  getWorkflowsByTask(@Param('taskId') taskId: string) {
    return this.emailWorkflowService.getWorkflowsByTask(taskId);
  }

  // Email generation and management endpoints
  @Post('emails/generate')
  @ApiOperation({ summary: 'Generate a new email using AI' })
  @ApiResponse({ status: 201, description: 'Email generated successfully' })
  @ApiResponse({ status: 404, description: 'Workflow or recipient not found' })
  generateEmail(@Body() generateEmailDto: GenerateEmailDto) {
    return this.emailEngineService.generateEmail(generateEmailDto);
  }

  @Get('emails')
  @ApiOperation({ summary: 'Get all emails' })
  @ApiQuery({ name: 'workflowId', required: false })
  @ApiResponse({ status: 200, description: 'Return all emails' })
  findAllEmails(@Query('workflowId') workflowId?: string) {
    return this.emailEngineService.findAllEmails(workflowId);
  }

  @Get('emails/:id')
  @ApiOperation({ summary: 'Get a specific email' })
  @ApiResponse({ status: 200, description: 'Return the email' })
  @ApiResponse({ status: 404, description: 'Email not found' })
  findOneEmail(@Param('id') id: string) {
    return this.emailEngineService.findOneEmail(id);
  }

  @Patch('emails/:id/status')
  @ApiOperation({ summary: 'Update email status' })
  @ApiResponse({ status: 200, description: 'Email status updated' })
  updateEmailStatus(@Param('id') id: string, @Body('status') status: string) {
    return this.emailEngineService.updateEmailStatus(id, status);
  }

  @Post('emails/send')
  @ApiOperation({ summary: 'Mark email as sent' })
  @ApiResponse({ status: 200, description: 'Email marked as sent' })
  sendEmail(@Body() sendEmailDto: SendEmailDto) {
    return this.emailEngineService.markEmailAsSent(sendEmailDto.emailId);
  }

  @Post('emails/reply')
  @ApiOperation({ summary: 'Record a reply to an email' })
  @ApiResponse({ status: 200, description: 'Reply recorded successfully' })
  recordReply(@Body() recordReplyDto: RecordReplyDto) {
    return this.emailEngineService.recordReply(recordReplyDto);
  }

  @Patch('emails/:id/content')
  @ApiOperation({ summary: 'Update email content' })
  @ApiResponse({ status: 200, description: 'Email content updated' })
  updateEmailContent(
    @Param('id') id: string,
    @Body('subject') subject: string,
    @Body('body') body: string,
  ) {
    return this.emailEngineService.updateEmailContent(id, subject, body);
  }

  @Post('emails/:id/regenerate')
  @ApiOperation({ summary: 'Regenerate an email with AI' })
  @ApiResponse({ status: 201, description: 'Email regenerated successfully' })
  regenerateEmail(
    @Param('id') id: string,
    @Body('context') context?: Record<string, any>,
  ) {
    return this.emailEngineService.regenerateEmail(id, context);
  }

  @Delete('emails/:id')
  @ApiOperation({ summary: 'Delete an email' })
  @ApiResponse({ status: 200, description: 'Email deleted' })
  deleteEmail(@Param('id') id: string) {
    return this.emailEngineService.deleteEmail(id);
  }

  @Get('emails/recipient/:recipientType/:recipientId')
  @ApiOperation({ summary: 'Get emails by recipient' })
  @ApiResponse({ status: 200, description: 'Return emails for recipient' })
  getEmailsByRecipient(
    @Param('recipientType') recipientType: string,
    @Param('recipientId') recipientId: string,
  ) {
    return this.emailEngineService.getEmailsByRecipient(
      recipientId,
      recipientType,
    );
  }

  // Email template generation endpoints
  @Post('templates/generate')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Generate an email template' })
  @ApiResponse({
    status: 201,
    description: 'Email template generated successfully',
  })
  @ApiResponse({ status: 400, description: 'Invalid template type' })
  generateEmailTemplate(
    @Body() generateTemplateDto: GenerateTemplateDto,
    @Req() req: Request,
  ) {
    // Best-effort: auto-fill userId from request context or headers if not provided
    if (!generateTemplateDto.userId) {
      const r: any = req as any;
      const userIdFromJwt: string | undefined = r?.user?.id || r?.user?.sub;
      const userIdFromHeader =
        (req.headers['x-user-id'] as string) || undefined;
      generateTemplateDto.userId =
        userIdFromJwt || userIdFromHeader || generateTemplateDto.userId;
    }
    // Log the user id fetched from the auth token (if present)
    const authUser: any = (req as any)?.user;
    const authUserId = authUser?.id || authUser?.sub || null;
    if (authUserId) {
      this.logger.log(`Auth user id (from JWT): ${authUserId}`);
    } else {
      this.logger.log(
        'No auth user in request (JWT not present or guard not applied).',
      );
    }
    this.logger.log('=== TEMPLATE GENERATION ENDPOINT CALLED ===');
    this.logger.log('Request body received from frontend:');
    this.logger.log(JSON.stringify(generateTemplateDto, null, 2));
    this.logger.log('==========================================');

    return this.emailEngineService.generateEmailTemplate(generateTemplateDto);
  }

  // Email sending endpoints
  @Post('emails/send-personalized')
  @ApiOperation({
    summary: 'Send personalized email to a single vendor',
    description:
      'Takes a template, personalizes it for a specific vendor using AI, and creates a draft email ready to send',
  })
  @ApiResponse({
    status: 201,
    description: 'Email personalized and saved successfully',
    schema: {
      example: {
        success: true,
        email: {
          id: 'email-uuid',
          subject: 'Personalized Subject',
          body: 'Personalized Body',
          recipientEmail: 'vendor@example.com',
          status: 'draft',
        },
        message: 'Email personalized and saved successfully',
        note: 'Email sending integration pending - email saved as draft',
      },
    },
  })
  @ApiResponse({ status: 404, description: 'Task or vendor not found' })
  sendPersonalizedEmail(
    @Body() sendPersonalizedEmailDto: SendPersonalizedEmailDto,
  ) {
    this.logger.log('=== SEND PERSONALIZED EMAIL ENDPOINT CALLED ===');
    this.logger.log('Request body:');
    this.logger.log(JSON.stringify(sendPersonalizedEmailDto, null, 2));
    this.logger.log('===============================================');

    return this.emailEngineService.sendPersonalizedEmail(
      sendPersonalizedEmailDto,
    );
  }

  @Post('emails/send-bulk')
  @ApiOperation({
    summary: 'Send personalized emails to multiple vendors',
    description:
      'Takes a template, personalizes it for each vendor using AI, and creates draft emails ready to send',
  })
  @ApiResponse({
    status: 201,
    description: 'Bulk emails processed successfully',
    schema: {
      example: {
        success: true,
        total: 5,
        succeeded: 4,
        failed: 1,
        results: [
          {
            vendorId: 'vendor-1',
            success: true,
            emailId: 'email-1',
            recipientEmail: 'vendor1@example.com',
          },
        ],
        errors: [
          { vendorId: 'vendor-2', success: false, error: 'Vendor not found' },
        ],
        message: 'Bulk email operation completed: 4 successful, 1 failed',
      },
    },
  })
  @ApiResponse({ status: 404, description: 'Task not found' })
  sendBulkEmails(@Body() sendBulkEmailsDto: SendBulkEmailsDto) {
    this.logger.log('=== SEND BULK EMAILS ENDPOINT CALLED ===');
    this.logger.log('Request body:');
    this.logger.log(JSON.stringify(sendBulkEmailsDto, null, 2));
    this.logger.log(`Number of vendors: ${sendBulkEmailsDto.vendorIds.length}`);
    this.logger.log('========================================');

    return this.emailEngineService.sendBulkEmails(sendBulkEmailsDto);
  }
}

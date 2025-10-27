import { Module } from '@nestjs/common';
import { WorkflowsService } from './workflows.service';
import { WorkflowsController } from './workflows.controller';
import { WorkflowFieldService } from './workflow-field.service';
import { WorkflowFieldController } from './workflow-field.controller';
import { PrismaModule } from '../prisma/prisma.module';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [PrismaModule, AuthModule],
  controllers: [WorkflowsController, WorkflowFieldController],
  providers: [WorkflowsService, WorkflowFieldService],
  exports: [WorkflowsService, WorkflowFieldService],
})
export class WorkflowsModule {}

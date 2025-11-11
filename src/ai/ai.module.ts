import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AiController } from './ai.controller';
import { AiService } from './ai.service';
import { AiAgentService } from './agents/ai-agent.service';
import { EventCreationAgent } from './agents/event-creation.agent';
import { OpenAIProvider } from './providers/openai.provider';
import { ContextService } from './services/context.service';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [ConfigModule, PrismaModule],
  controllers: [AiController],
  providers: [
    AiService,
    AiAgentService,
    EventCreationAgent,
    OpenAIProvider,
    ContextService,
  ],
  exports: [AiService, AiAgentService, EventCreationAgent],
})
export class AiModule {}

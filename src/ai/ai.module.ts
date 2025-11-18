import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { AiController } from './ai.controller';
import { AiService } from './ai.service';
import { AiAgentService } from './agents/ai-agent.service';
import { EventCreationAgent } from './agents/event-creation.agent';
import { GeminiProvider } from './providers/gemini.provider';
import { ContextService } from './services/context.service';
import { VoiceSessionService } from './services/voice-session.service';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [ConfigModule, PrismaModule, JwtModule.register({})],
  controllers: [AiController],
  providers: [
    AiService,
    AiAgentService,
    EventCreationAgent,
    GeminiProvider,
    ContextService,
    VoiceSessionService,
  ],
  exports: [AiService, AiAgentService, EventCreationAgent],
})
export class AiModule {}

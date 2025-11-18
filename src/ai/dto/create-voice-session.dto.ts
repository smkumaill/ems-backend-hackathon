import { IsOptional, IsString, IsObject } from 'class-validator';

export class CreateVoiceSessionDto {
  @IsOptional()
  @IsString()
  conversationId?: string;

  @IsOptional()
  @IsString()
  title?: string;

  @IsOptional()
  @IsObject()
  metadata?: Record<string, any>;
}

export class VoiceSessionResponseDto {
  sessionId: string;
  sessionToken: string;
  expiresAt: string;
  conversationId: string;
  model: string;
  websocketUrl: string;
  httpEndpoint: string;
  toolCallbackUrl: string;
  metadata?: Record<string, any>;
}

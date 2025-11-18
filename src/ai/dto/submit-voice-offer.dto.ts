import { IsNotEmpty, IsObject, IsOptional, IsString } from 'class-validator';

export class SubmitVoiceOfferDto {
  @IsNotEmpty()
  @IsString()
  sessionToken: string;

  @IsNotEmpty()
  @IsObject()
  offer: Record<string, any>;

  @IsOptional()
  @IsString()
  conversationId?: string;
}

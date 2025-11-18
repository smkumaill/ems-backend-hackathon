import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { randomUUID } from 'crypto';
import axios from 'axios';

export interface VoiceSessionPayload {
  conversationId: string;
  metadata?: Record<string, any>;
}

export interface VoiceSessionResult {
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

@Injectable()
export class VoiceSessionService {
  constructor(
    private readonly configService: ConfigService,
    private readonly jwtService: JwtService,
  ) {}

  createSession(
    userId: string,
    payload: VoiceSessionPayload,
  ): VoiceSessionResult {
    const ttlSeconds = parseInt(
      this.configService.get<string>('VOICE_SESSION_TTL') || '900',
      10,
    );
    const expiresAt = new Date(Date.now() + ttlSeconds * 1000);
    const sessionId = randomUUID();
    const secret =
      this.configService.get<string>('VOICE_SESSION_SECRET') ||
      this.configService.get<string>('JWT_SECRET') ||
      'voice-session-secret';

    const tokenPayload = {
      sub: userId,
      sessionId,
      conversationId: payload.conversationId,
    };

    const sessionToken = this.jwtService.sign(tokenPayload, {
      secret,
      expiresIn: ttlSeconds,
    });

    const model =
      this.configService.get<string>('GEMINI_LIVE_MODEL') ||
      this.configService.get<string>('GEMINI_MODEL') ||
      'gemini-1.5-flash';

    const websocketUrl =
      this.configService.get<string>('GEMINI_LIVE_WEBSOCKET_URL') ||
      'wss://generativelanguage.googleapis.com/v1beta/live:connect';

    const httpEndpoint =
      this.configService.get<string>('GEMINI_LIVE_HTTP_URL') ||
      'https://generativelanguage.googleapis.com/v1beta/live:connect';

    const toolCallbackUrl =
      this.configService.get<string>('GEMINI_LIVE_TOOL_CALLBACK_URL') ||
      '/ai/chat';

    return {
      sessionId,
      sessionToken,
      expiresAt: expiresAt.toISOString(),
      conversationId: payload.conversationId,
      model,
      websocketUrl,
      httpEndpoint,
      toolCallbackUrl,
      metadata: payload.metadata,
    };
  }

  async forwardOffer(sessionToken: string, offer: Record<string, any>) {
    const httpEndpoint =
      this.configService.get<string>('GEMINI_LIVE_HTTP_URL') ||
      'https://generativelanguage.googleapis.com/v1beta/live:connect';

    try {
      const response = await axios.post(httpEndpoint, offer, {
        headers: {
          Authorization: `Bearer ${sessionToken}`,
          'Content-Type': 'application/json',
        },
      });

      return response.data;
    } catch (error) {
      if (axios.isAxiosError(error)) {
        throw new Error(
          `Failed to exchange SDP with Gemini Live: ${error.response?.status} ${error.response?.statusText}`,
        );
      }
      throw error;
    }
  }
}

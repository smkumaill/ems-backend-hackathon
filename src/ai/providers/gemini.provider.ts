import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  Content,
  GenerateContentRequest,
  GoogleGenerativeAI,
  Schema,
} from '@google/generative-ai';

export type GeminiChatMessage = {
  role: 'system' | 'user' | 'assistant';
  content: string;
};

@Injectable()
export class GeminiProvider {
  private readonly logger = new Logger(GeminiProvider.name);
  private readonly client: GoogleGenerativeAI;
  private readonly modelName: string;
  private readonly defaultTemperature: number;
  private readonly defaultMaxTokens: number;
  private readonly maskedApiKey: string;

  constructor(private readonly configService: ConfigService) {
    const apiKey =
      this.configService.get<string>('GEMINI_API_KEY') ||
      this.configService.get<string>('AI_API_KEY') ||
      process.env.GOOGLE_API_KEY ||
      process.env.OPENAI_API_KEY;

    if (!apiKey) {
      throw new Error('GEMINI_API_KEY is not configured');
    }

    this.client = new GoogleGenerativeAI(apiKey);
    this.maskedApiKey =
      apiKey.length > 10
        ? `${apiKey.slice(0, 6)}...${apiKey.slice(-4)}`
        : `${apiKey.slice(0, 3)}...`;
    this.modelName =
      this.configService.get<string>('GEMINI_MODEL') ||
      this.configService.get<string>('AI_MODEL') ||
      'gemini-1.5-flash';
    this.defaultTemperature = parseFloat(
      this.configService.get<string>('AI_TEMPERATURE') || '0.7',
    );
    this.defaultMaxTokens = parseInt(
      this.configService.get<string>('AI_MAX_TOKENS') || '2000',
      10,
    );

    this.logger.log(
      `Gemini provider initialized with model: ${this.modelName}`,
    );
  }

  async generateChatCompletion(
    messages: GeminiChatMessage[],
    options?: {
      temperature?: number;
      maxTokens?: number;
      responseSchema?: Schema;
      responseMimeType?: string;
    },
  ): Promise<{
    content: string;
    toolCalls?: any[];
    usage?: {
      promptTokens: number;
      completionTokens: number;
      totalTokens: number;
    };
  }> {
    const payload = this.buildRequestPayload(messages, options);
    const model = this.client.getGenerativeModel({
      model: this.modelName,
    });

    try {
      this.logger.log(
        `Gemini request using model ${this.modelName} with API key ${this.maskedApiKey}`,
      );
      const result = await model.generateContent(payload);
      return this.mapResponse(result.response);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unknown Gemini error';
      const stack = error instanceof Error ? error.stack : undefined;
      this.logger.error(`Gemini API error: ${message}`, stack);
      throw error;
    }
  }

  async streamChatCompletion(
    messages: GeminiChatMessage[],
    options?: {
      temperature?: number;
      maxTokens?: number;
    },
  ): Promise<{
    stream: AsyncGenerator<string>;
    finalResponse: Promise<{
      content: string;
      toolCalls?: any[];
      usage?: {
        promptTokens: number;
        completionTokens: number;
        totalTokens: number;
      };
    }>;
  }> {
    const payload = this.buildRequestPayload(messages, options);
    const model = this.client.getGenerativeModel({
      model: this.modelName,
    });

    try {
      this.logger.log(
        `Gemini streaming request using model ${this.modelName} with API key ${this.maskedApiKey}`,
      );

      const result = await model.generateContentStream(payload);

      const stream = this.transformStream(result.stream);
      const finalResponse = result.response.then((response) =>
        this.mapResponse(response),
      );

      return { stream, finalResponse };
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unknown Gemini error';
      const stack = error instanceof Error ? error.stack : undefined;
      this.logger.error(`Gemini streaming API error: ${message}`, stack);
      throw error;
    }
  }

  private buildRequestPayload(
    messages: GeminiChatMessage[],
    options?: {
      temperature?: number;
      maxTokens?: number;
      responseSchema?: Schema;
      responseMimeType?: string;
    },
  ) {
    const systemInstructions = messages
      .filter((message) => message.role === 'system')
      .map((message) => message.content)
      .join('\n\n');

    const conversationMessages = messages.filter(
      (message) => message.role !== 'system',
    );

    const contents: Content[] = conversationMessages.map((message) => ({
      role: message.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: message.content }],
    }));

    const generationConfig: GenerateContentRequest['generationConfig'] = {
      temperature: options?.temperature ?? this.defaultTemperature,
      maxOutputTokens: options?.maxTokens ?? this.defaultMaxTokens,
    };

    if (options?.responseSchema) {
      generationConfig.responseSchema = options.responseSchema;
      generationConfig.responseMimeType =
        options.responseMimeType || 'application/json';
    }

    return {
      contents,
      systemInstruction: systemInstructions
        ? { role: 'system', parts: [{ text: systemInstructions }] }
        : undefined,
      generationConfig,
    };
  }

  private mapResponse(response: any) {
    const usage = response.usageMetadata;
    const promptFeedback = response.promptFeedback;

    if (promptFeedback?.blockReason) {
      this.logger.error(
        `Gemini blocked request: ${promptFeedback.blockReason} ${promptFeedback.blockReasonMessage || ''}`,
      );
      throw new Error(
        `Gemini blocked the request: ${promptFeedback.blockReason}`,
      );
    }

    const textOutput = this.extractText(response);
    if (!textOutput) {
      this.logger.error(
        'Gemini returned empty response. Raw candidates:',
        JSON.stringify(response.candidates || [], null, 2),
      );
      throw new Error('Gemini returned an empty response');
    }

    return {
      content: textOutput,
      toolCalls: undefined,
      usage: usage
        ? {
            promptTokens: usage.promptTokenCount ?? 0,
            completionTokens: usage.candidatesTokenCount ?? 0,
            totalTokens: usage.totalTokenCount ?? 0,
          }
        : undefined,
    };
  }

  private transformStream(stream: AsyncGenerator<any>) {
    const self = this;
    return (async function* () {
      for await (const chunk of stream) {
        const delta = self.extractChunkText(chunk);
        if (delta) {
          yield delta;
        }
      }
    })();
  }

  private extractText(response: any): string | null {
    if (!response) {
      return null;
    }

    const textFromHelper =
      typeof response.text === 'function' ? response.text() : null;
    if (textFromHelper && textFromHelper.trim().length > 0) {
      return textFromHelper;
    }

    const candidate =
      response.candidates?.find((c: any) =>
        c.content?.parts?.some((part: any) => typeof part.text === 'string'),
      ) || null;

    if (!candidate) {
      return null;
    }

    const combined = candidate.content.parts
      .map((part: any) => part.text)
      .filter((part: any) => typeof part === 'string' && part.trim().length > 0)
      .join('\n')
      .trim();

    return combined || null;
  }

  private extractChunkText(chunk: any): string | null {
    if (!chunk) {
      return null;
    }

    const candidate = chunk.candidates?.[0];
    if (!candidate || !candidate.content?.parts) {
      return null;
    }

    const text = candidate.content.parts
      .map((part: any) => (typeof part.text === 'string' ? part.text : ''))
      .join('');

    const normalized = text.replace(/\u0000/g, '');
    return normalized.length > 0 ? normalized : null;
  }
}

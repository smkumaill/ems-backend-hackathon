import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import OpenAI from 'openai';
import { ChatCompletionMessageParam } from 'openai/resources/chat/completions';

@Injectable()
export class OpenAIProvider {
  private readonly logger = new Logger(OpenAIProvider.name);
  private readonly openai: OpenAI;
  private readonly model: string;

  constructor(private readonly configService: ConfigService) {
    const apiKey = this.configService.get<string>('OPENAI_API_KEY');
    
    if (!apiKey) {
      throw new Error('OPENAI_API_KEY is not configured');
    }

    this.openai = new OpenAI({ apiKey });
    this.model = this.configService.get<string>('AI_MODEL') || 'gpt-4-turbo-preview';
    
    this.logger.log(`OpenAI provider initialized with model: ${this.model}`);
  }

  async generateChatCompletion(
    messages: ChatCompletionMessageParam[],
    options?: {
      temperature?: number;
      maxTokens?: number;
      tools?: OpenAI.Chat.Completions.ChatCompletionTool[];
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
    try {
      const temperature = options?.temperature ?? 
        parseFloat(this.configService.get<string>('AI_TEMPERATURE') || '0.7');
      
      const maxTokens = options?.maxTokens ?? 
        parseInt(this.configService.get<string>('AI_MAX_TOKENS') || '2000', 10);

      this.logger.debug(`Generating completion with ${messages.length} messages`);

      const completion = await this.openai.chat.completions.create({
        model: this.model,
        messages,
        temperature,
        max_tokens: maxTokens,
        tools: options?.tools,
      });

      const choice = completion.choices[0];
      
      return {
        content: choice.message.content || '',
        toolCalls: choice.message.tool_calls?.map((tc: any) => ({
          id: tc.id,
          type: tc.type,
          function: {
            name: tc.function?.name,
            arguments: tc.function?.arguments ? JSON.parse(tc.function.arguments) : {},
          },
        })),
        usage: {
          promptTokens: completion.usage?.prompt_tokens || 0,
          completionTokens: completion.usage?.completion_tokens || 0,
          totalTokens: completion.usage?.total_tokens || 0,
        },
      };
    } catch (error) {
      this.logger.error(`OpenAI API error: ${error.message}`, error.stack);
      throw error;
    }
  }
}

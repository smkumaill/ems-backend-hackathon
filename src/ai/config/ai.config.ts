export interface AiConfig {
  provider: 'openai' | 'anthropic' | 'google';
  apiKey: string;
  model: string;
  temperature: number;
  maxTokens: number;
}

export const aiConfig = (): { ai: AiConfig } => ({
  ai: {
    provider: (process.env.AI_PROVIDER as any) || 'openai',
    apiKey: process.env.AI_API_KEY || '',
    model: process.env.AI_MODEL || 'gpt-4-turbo-preview',
    temperature: parseFloat(process.env.AI_TEMPERATURE || '0.7'),
    maxTokens: parseInt(process.env.AI_MAX_TOKENS || '2000', 10),
  },
});

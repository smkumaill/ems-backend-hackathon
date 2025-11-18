import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { GeminiProvider } from '../providers/gemini.provider';

export interface EventCreationData {
  title?: string;
  type?: string;
  startDate?: string;
  startTime?: string;
  endDate?: string;
  endTime?: string;
  expectedAttendees?: number;
  senderEmail?: string;
  city?: string;
  venue?: string;
}

export interface ValidationResult {
  isComplete: boolean;
  missingFields: string[];
  extractedData: EventCreationData;
  nextQuestion?: string;
}

@Injectable()
export class EventCreationAgent {
  private readonly logger = new Logger(EventCreationAgent.name);

  // Required fields for event creation
  private readonly requiredFields = [
    'title',
    'type',
    'startDate',
    'startTime',
    'endDate',
    'endTime',
    'expectedAttendees',
    'senderEmail',
    'city',
  ];

  // Optional fields
  private readonly optionalFields = ['venue'];

  // Field descriptions for better AI understanding
  private readonly fieldDescriptions = {
    title: 'The name/title of the event',
    type: 'The type of event (e.g., conference, wedding, corporate, seminar, workshop)',
    startDate: 'Start date in format DD/MM/YYYY or MM/DD/YYYY',
    startTime: 'Start time in format HH:MM AM/PM',
    endDate: 'End date in format DD/MM/YYYY or MM/DD/YYYY',
    endTime: 'End time in format HH:MM AM/PM',
    expectedAttendees: 'Expected number of attendees (numeric value)',
    senderEmail: 'Email address of the event organizer/sender',
    city: 'City where the event will take place',
    venue: 'Venue name or location (optional)',
  };

  constructor(
    private readonly prisma: PrismaService,
    private readonly geminiProvider: GeminiProvider,
  ) {}

  /**
   * Extract event information from user message
   */
  async extractEventData(
    userMessage: string,
    conversationHistory: Array<{ role: string; content: string }>,
    currentData: EventCreationData = {},
  ): Promise<ValidationResult> {
    this.logger.debug('Extracting event data from user message');

    const extractionPrompt = `You are an event information extraction assistant. Extract event details from the user's message and update the existing data.

Current Event Data:
${JSON.stringify(currentData, null, 2)}

User's Latest Message: "${userMessage}"

Extract and return ONLY the fields that are mentioned or can be inferred from the user's message. Return as JSON.

Required fields:
${this.requiredFields.map((f) => `- ${f}: ${this.fieldDescriptions[f]}`).join('\n')}

Optional fields:
${this.optionalFields.map((f) => `- ${f}: ${this.fieldDescriptions[f]}`).join('\n')}

IMPORTANT RULES:
1. Only extract information explicitly mentioned or clearly implied
2. For dates, convert to DD/MM/YYYY format
3. For times, convert to HH:MM AM/PM format
4. For expectedAttendees, extract only the number
5. Keep the city name as provided
6. If a field is not mentioned, don't include it in the response
7. Return ONLY valid JSON, no additional text

Example response:
{
  "title": "Annual Tech Conference",
  "type": "conference",
  "startDate": "15/01/2025",
  "expectedAttendees": 200
}`;

    let updatedData: EventCreationData = { ...currentData };

    try {
      const response = await this.geminiProvider.generateChatCompletion(
        [
          { role: 'system', content: extractionPrompt },
          { role: 'user', content: userMessage },
        ],
        {
          temperature: 0.3, // Low temperature for precise extraction
          maxTokens: 500,
        },
      );

      // Parse extracted data
      let extractedData: Partial<EventCreationData> = {};
      try {
        const cleanedContent = response.content
          .replace(/```json\n?/g, '')
          .replace(/```\n?/g, '')
          .trim();
        const parsed: unknown = JSON.parse(cleanedContent);
        if (parsed && typeof parsed === 'object') {
          extractedData = parsed as Partial<EventCreationData>;
        }
      } catch (error) {
        this.logger.warn(
          'Failed to parse extracted data, using empty object',
          error instanceof Error ? error.stack : String(error),
        );
      }

      // Merge with current data
      updatedData = {
        ...currentData,
        ...extractedData,
      };

      // Validate and check missing fields
      const validation = await this.validateEventData(updatedData);

      return validation;
    } catch (error) {
      if (
        error instanceof Error &&
        error.message.includes('Gemini returned an empty response')
      ) {
        this.logger.warn(
          'Gemini returned an empty response while extracting event data; falling back to generic question.',
        );
        return this.buildFallbackValidation(updatedData);
      }

      this.logger.error('Error extracting event data', error);
      throw error;
    }
  }

  /**
   * Validate if all required fields are present and generate next question
   */
  async validateEventData(data: EventCreationData): Promise<ValidationResult> {
    this.logger.debug('Validating event data');

    // Check which required fields are missing
    const missingFields = this.requiredFields.filter(
      (field) => !data[field] || data[field] === '',
    );

    const isComplete = missingFields.length === 0;

    if (isComplete) {
      return {
        isComplete: true,
        missingFields: [],
        extractedData: data,
      };
    }

    // Generate smart follow-up question
    const nextQuestion = await this.generateFollowUpQuestion(
      missingFields,
      data,
    );

    return {
      isComplete: false,
      missingFields,
      extractedData: data,
      nextQuestion,
    };
  }

  /**
   * Generate contextual follow-up question for missing fields
   */
  private async generateFollowUpQuestion(
    missingFields: string[],
    currentData: EventCreationData,
  ): Promise<string> {
    // Take the first 3 missing fields to ask about
    const fieldsToAskAbout = missingFields.slice(0, 3);

    const questionPrompt = `You are a friendly event planning assistant. Generate a natural, conversational question to gather missing event information.

Current Event Information:
${
  Object.entries(currentData)
    .filter(([, value]) => value)
    .map(([key, value]) => `- ${key}: ${value}`)
    .join('\n') || 'None yet'
}

Missing Required Information:
${fieldsToAskAbout.map((f) => `- ${f}: ${this.fieldDescriptions[f]}`).join('\n')}

Generate ONE friendly question that asks for ${fieldsToAskAbout.length === 1 ? 'this information' : 'these details'}. 
- Be conversational and natural
- If asking for multiple fields, combine them into one smooth question
- Don't sound robotic or like a form
- Be encouraging and helpful

Return ONLY the question, no additional text.`;

    try {
      const response = await this.geminiProvider.generateChatCompletion(
        [
          { role: 'system', content: questionPrompt },
          {
            role: 'user',
            content: `Generate a follow-up question for: ${fieldsToAskAbout.join(', ')}`,
          },
        ],
        {
          temperature: 0.7,
          maxTokens: 200,
        },
      );

      return response.content.trim();
    } catch (error) {
      if (
        error instanceof Error &&
        error.message.includes('Gemini returned an empty response')
      ) {
        this.logger.warn(
          'Gemini returned an empty response when generating a follow-up question; using a generic prompt.',
        );
      } else {
        this.logger.error('Error generating follow-up question', error);
      }
      // Fallback to a generic question
      return this.getGenericQuestion(fieldsToAskAbout[0]);
    }
  }

  /**
   * Fallback generic questions
   */
  private getGenericQuestion(field: string): string {
    const genericQuestions: Record<string, string> = {
      title: 'What would you like to call this event?',
      type: 'What type of event is this? (e.g., conference, wedding, corporate event)',
      startDate: 'When does the event start? Please provide the date.',
      startTime: 'What time does the event begin?',
      endDate: 'When does the event end? Please provide the date.',
      endTime: 'What time will the event conclude?',
      expectedAttendees: 'How many people are you expecting to attend?',
      senderEmail: "What's the best email to use for event communications?",
      city: 'In which city will the event take place?',
      venue: 'Do you have a specific venue in mind?',
    };

    return genericQuestions[field] || `Could you please provide the ${field}?`;
  }

  private buildFallbackValidation(data: EventCreationData): ValidationResult {
    const missingFields = this.requiredFields.filter(
      (field) => !data[field] || data[field] === '',
    );

    return {
      isComplete: missingFields.length === 0,
      missingFields,
      extractedData: data,
      nextQuestion: missingFields.length
        ? this.getGenericQuestion(missingFields[0])
        : undefined,
    };
  }

  /**
   * Create the event in the database
   */
  async createEvent(userId: string, data: EventCreationData): Promise<any> {
    this.logger.log(`Creating event for user: ${userId}`);

    // Validate all required fields are present
    if (
      !data.title ||
      !data.startDate ||
      !data.endDate ||
      !data.expectedAttendees
    ) {
      throw new Error('Missing required event fields');
    }

    try {
      // Parse dates
      const startDate = this.parseDate(data.startDate);

      // Create event
      const event = await this.prisma.event.create({
        data: {
          name: data.title,
          eventDate: startDate,
          startTime: data.startTime || '09:00 AM',
          endTime: data.endTime || '05:00 PM',
          city: data.city || '',
          venue: data.venue || null,
          attendeeCount: parseInt(data.expectedAttendees.toString(), 10),
          details: `Event Type: ${data.type}\nOrganizer Email: ${data.senderEmail}`,
          owners: {
            create: {
              userId: userId,
            },
          },
        },
        include: {
          owners: {
            include: {
              user: {
                select: {
                  id: true,
                  name: true,
                  email: true,
                },
              },
            },
          },
        },
      });

      this.logger.log(`Event created successfully: ${event.id}`);
      return event;
    } catch (error) {
      this.logger.error('Error creating event', error);
      throw error;
    }
  }

  /**
   * Parse date string to Date object
   */
  private parseDate(dateString: string): Date {
    // Handle DD/MM/YYYY format
    const parts = dateString.split('/');
    if (parts.length === 3) {
      const day = parseInt(parts[0], 10);
      const month = parseInt(parts[1], 10) - 1; // JS months are 0-indexed
      const year = parseInt(parts[2], 10);
      return new Date(year, month, day);
    }

    // Fallback to native Date parsing
    return new Date(dateString);
  }

  /**
   * Generate a summary of the collected event data
   */
  generateEventSummary(data: EventCreationData): string {
    return `
📅 Event Summary:

• Title: ${data.title}
• Type: ${data.type}
• Date: ${data.startDate} to ${data.endDate}
• Time: ${data.startTime} - ${data.endTime}
• Location: ${data.city}${data.venue ? ` at ${data.venue}` : ''}
• Expected Attendees: ${data.expectedAttendees}
• Organizer Email: ${data.senderEmail}

Does this look correct?
    `.trim();
  }
}

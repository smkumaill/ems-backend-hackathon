import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import OpenAI from 'openai';

export interface GeneratedEmail {
  subject: string;
  body: string;
  signature: string;
  tone: string;
  suggestions?: string[];
}

export interface EmailTemplate {
  subjectTemplate: string;
  bodyTemplate: string;
  signatureTemplate: string;
  placeholders: string[];
  instructions: string[];
  tone: string;
}

export interface EmailGenerationContext {
  eventName?: string;
  eventDate?: Date;
  startTime?: string;
  endTime?: string;
  city?: string;
  venue?: string;
  attendeeCount?: number;
  details?: string;
  taskName?: string;
  taskType?: string;
  budget?: string;
  foodPreferences?: string;
  recipientName?: string;
  recipientCompany?: string;
  recipientCategory?: string;
  previousEmails?: Array<{ subject: string; body: string; reply?: string }>;
  stage: string;
  additionalContext?: Record<string, any>;
  // Sender (current user) info for signature personalization
  senderName?: string;
  senderEmail?: string;
  senderCompany?: string;
  senderPhone?: string;
}

@Injectable()
export class EmailGenerationService {
  private readonly logger = new Logger(EmailGenerationService.name);
  private openai: OpenAI;

  constructor(private configService: ConfigService) {
    const apiKey = this.configService.get<string>('OPENAI_API_KEY');
    if (!apiKey) {
      this.logger.warn('OPENAI_API_KEY not found in environment variables');
    }
    this.openai = new OpenAI({ apiKey });
  }

  // Heuristic: strip common sign-offs if the model accidentally included a signature in the body
  private extractSignatureFromBody(text: string): {
    clean: string;
    signature?: string;
  } {
    if (!text) return { clean: text };
    const lines = text.replace(/\s+$/s, '').split(/\r?\n/);
    const signoffRegex =
      /^(best( regards)?|regards|sincerely|kind regards|thanks|thank you|warm regards|cheers)\b[\s,]*$/i;
    let idx = -1;
    for (let i = lines.length - 1; i >= 0; i--) {
      if (signoffRegex.test(lines[i].trim())) {
        idx = i;
        break;
      }
    }
    if (idx >= 0) {
      const signature = lines.slice(idx).join('\n').trim();
      const clean = lines.slice(0, idx).join('\n').trim();
      return { clean, signature };
    }
    return { clean: text.trim() };
  }

  private formatDateForSubject(date?: Date | string): string {
    if (!date) return '[DATE]';
    try {
      const d = typeof date === 'string' ? new Date(date) : date;
      if (isNaN(d.getTime())) return '[DATE]';
      return d.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      });
    } catch {
      return '[DATE]';
    }
  }

  private buildInquirySubject(
    eventName?: string,
    eventDate?: Date | string,
  ): string {
    const name =
      eventName && `${eventName}`.trim().length > 0 ? eventName : '[EVENT]';
    const dateStr = this.formatDateForSubject(eventDate);
    return `Inquiry for ${name} on ${dateStr}`;
  }

  async generateVenueInquiryEmail(
    context: EmailGenerationContext,
  ): Promise<GeneratedEmail> {
    const systemPrompt = this.getSystemPromptForStage(
      'venue-scouting',
      context.stage,
    );
    const userPrompt = this.buildVenueInquiryPrompt(context);
    const generated = await this.generateEmailWithStructuredOutput(
      systemPrompt,
      userPrompt,
    );
    // Enforce subject format: "Inquiry for {event} on {date}"
    generated.subject = this.buildInquirySubject(
      context.eventName,
      context.eventDate,
    );
    return generated;
  }

  async generateAttendeeInviteEmail(
    context: EmailGenerationContext,
  ): Promise<GeneratedEmail> {
    const systemPrompt = this.getSystemPromptForStage(
      'invite-attendees',
      context.stage,
    );
    const userPrompt = this.buildAttendeeInvitePrompt(context);

    return this.generateEmailWithStructuredOutput(systemPrompt, userPrompt);
  }

  async generateFollowUpEmail(
    context: EmailGenerationContext,
  ): Promise<GeneratedEmail> {
    const systemPrompt = `You are a professional event coordinator writing a follow-up email. 
Be polite, professional, and concise. Show understanding that the recipient is busy.

FORMATTING REQUIREMENTS (CRITICAL):
- Do NOT include any signature, sign-off, or sender information in the email body. No "Best regards", "Sincerely", names, titles, or contact information should appear in the body. The signature will be generated separately.
- Write in plain text format without markdown formatting. Do NOT use bold (**text**), italics, or any markdown syntax.
- Use DOUBLE line breaks (\\n\\n) to separate paragraphs for clear visual spacing.
- Each paragraph should be separated by a blank line.`;
    const userPrompt = this.buildFollowUpPrompt(context);

    return this.generateEmailWithStructuredOutput(systemPrompt, userPrompt);
  }

  async generateNegotiationEmail(
    context: EmailGenerationContext,
  ): Promise<GeneratedEmail> {
    const systemPrompt = `You are an experienced event coordinator negotiating with vendors. 
Be professional, respectful, and clear about requirements while staying within budget constraints.

FORMATTING REQUIREMENTS (CRITICAL):
- Do NOT include any signature, sign-off, or sender information in the email body. No "Best regards", "Sincerely", names, titles, or contact information should appear in the body. The signature will be generated separately.
- Write in plain text format without markdown formatting. Do NOT use bold (**text**), italics, or any markdown syntax.
- Use DOUBLE line breaks (\\n\\n) to separate paragraphs for clear visual spacing.
- Each paragraph should be separated by a blank line.`;
    const userPrompt = this.buildNegotiationPrompt(context);

    return this.generateEmailWithStructuredOutput(systemPrompt, userPrompt);
  }

  async generateEmailTemplate(
    templateType: string,
    context?: Partial<EmailGenerationContext>,
  ): Promise<EmailTemplate> {
    const systemPrompt = this.getTemplateSystemPrompt(templateType);
    const userPrompt = this.buildTemplatePrompt(templateType, context);

    this.logger.log('=== LLM PROMPT FOR TEMPLATE GENERATION ===');
    this.logger.log('--- SYSTEM PROMPT ---');
    this.logger.log(systemPrompt);
    this.logger.log('--- USER PROMPT ---');
    this.logger.log(userPrompt);
    this.logger.log('==========================================');
    const template = await this.generateTemplateWithStructuredOutput(
      systemPrompt,
      userPrompt,
    );
    // Enforce subject for venue inquiry templates
    if (templateType === 'venue-inquiry') {
      if (context && (context.eventName || context.eventDate)) {
        // Use actual values when event context is provided
        template.subjectTemplate = this.buildInquirySubject(
          context.eventName,
          context.eventDate,
        );
      } else {
        // Fall back to placeholders if no event context available
        template.subjectTemplate =
          'Inquiry for {{EVENT_NAME}} on {{EVENT_DATE}}';
      }
    }
    return template;
  }

  private async generateEmailWithStructuredOutput(
    systemPrompt: string,
    userPrompt: string,
  ): Promise<GeneratedEmail> {
    try {
      const completion = await this.openai.chat.completions.create({
        model: 'gpt-4o-mini',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
        response_format: {
          type: 'json_schema',
          json_schema: {
            name: 'email_response',
            strict: true,
            schema: {
              type: 'object',
              properties: {
                subject: {
                  type: 'string',
                  description: 'The email subject line',
                },
                body: {
                  type: 'string',
                  description: 'The email body content',
                },
                signature: {
                  type: 'string',
                  description: 'The email signature block',
                },
                tone: {
                  type: 'string',
                  description:
                    'The tone of the email (professional, friendly, formal, etc.)',
                },
                suggestions: {
                  type: 'array',
                  description: 'Optional suggestions for improving the email',
                  items: {
                    type: 'string',
                  },
                },
              },
              required: ['subject', 'body', 'signature', 'tone', 'suggestions'],
              additionalProperties: false,
            },
          },
        },
        temperature: 1,
      });

      const content = completion.choices[0].message.content;
      if (!content) {
        throw new Error('No content returned from OpenAI');
      }

      const parsedContent = JSON.parse(content);

      // Safety net: ensure no signature leaks into the body
      const bodySanitized = this.extractSignatureFromBody(
        parsedContent.body || '',
      );
      if (bodySanitized.signature && !parsedContent.signature) {
        parsedContent.signature = bodySanitized.signature;
      }
      parsedContent.body = bodySanitized.clean;

      this.logger.debug(`Generated email: ${parsedContent.subject}`);

      return parsedContent as GeneratedEmail;
    } catch (error) {
      this.logger.error('Error generating email:', error);
      throw new Error(`Failed to generate email: ${error.message}`);
    }
  }

  private getSystemPromptForStage(type: string, stage: string): string {
    const prompts = {
      'venue-scouting': {
        'initial-inquiry': `You are a professional event coordinator writing an initial inquiry email to a venue. 
Be professional, clear about the event requirements, and express genuine interest in their services.
Include specific details about the event and ask relevant questions about their availability, capacity, and pricing.

FORMATTING REQUIREMENTS (CRITICAL):
- Do NOT include any signature, sign-off, or sender information in the email body. No "Best regards", "Sincerely", names, titles, or contact information should appear in the body. The signature will be generated separately.
- Write in plain text format without markdown formatting. Do NOT use bold (**text**), italics, or any markdown syntax.
- Use DOUBLE line breaks (\\n\\n) to separate paragraphs for clear visual spacing.
- When listing items, use numbered format on separate lines (e.g., "1. Item one\\n2. Item two").
- Each paragraph should be separated by a blank line.
- Keep the greeting, body paragraphs, questions, and closing thoughts as separate paragraphs.`,
        'follow-up': `You are following up on a previous venue inquiry. 
Be polite and understanding that they may be busy. Gently remind them of your previous email and reiterate your interest.

FORMATTING REQUIREMENTS (CRITICAL):
- Do NOT include any signature, sign-off, or sender information in the email body. No "Best regards", "Sincerely", names, titles, or contact information should appear in the body. The signature will be generated separately.
- Write in plain text format without markdown formatting. Do NOT use bold (**text**), italics, or any markdown syntax.
- Use DOUBLE line breaks (\\n\\n) to separate paragraphs for clear visual spacing.
- Each paragraph should be separated by a blank line.`,
        negotiation: `You are negotiating with a venue about pricing and services. 
Be professional, highlight the value of the event, and try to find a mutually beneficial arrangement while staying within budget.

FORMATTING REQUIREMENTS (CRITICAL):
- Do NOT include any signature, sign-off, or sender information in the email body. No "Best regards", "Sincerely", names, titles, or contact information should appear in the body. The signature will be generated separately.
- Write in plain text format without markdown formatting. Do NOT use bold (**text**), italics, or any markdown syntax.
- Use DOUBLE line breaks (\\n\\n) to separate paragraphs for clear visual spacing.
- Each paragraph should be separated by a blank line.`,
        'final-confirmation': `You are confirming the final booking with a venue. 
Be clear, professional, and confirm all important details including date, time, pricing, and services included.

FORMATTING REQUIREMENTS (CRITICAL):
- Do NOT include any signature, sign-off, or sender information in the email body. No "Best regards", "Sincerely", names, titles, or contact information should appear in the body. The signature will be generated separately.
- Write in plain text format without markdown formatting. Do NOT use bold (**text**), italics, or any markdown syntax.
- Use DOUBLE line breaks (\\n\\n) to separate paragraphs for clear visual spacing.
- Each paragraph should be separated by a blank line.`,
      },
      'invite-attendees': {
        'initial-inquiry': `You are inviting someone to an event. 
Be warm, professional, and make them feel valued. Clearly communicate the event details and why their presence would be appreciated.
IMPORTANT: 
- Do NOT include any signature, sign-off, or sender information in the email body. No "Best regards", "Sincerely", names, titles, or contact information should appear in the body. The signature will be generated separately.
- Write in plain text format without markdown formatting. Do NOT use bold (**text**), italics, bullet points, or any markdown syntax.
- Use simple line breaks and spacing for readability.`,
        'follow-up': `You are following up on an event invitation. 
Be friendly and remind them of the event details while making it easy for them to confirm their attendance.
IMPORTANT: 
- Do NOT include any signature, sign-off, or sender information in the email body. No "Best regards", "Sincerely", names, titles, or contact information should appear in the body. The signature will be generated separately.
- Write in plain text format without markdown formatting. Do NOT use bold (**text**), italics, bullet points, or any markdown syntax.
- Use simple line breaks and spacing for readability.`,
        negotiation: `You are addressing concerns or questions an invitee has about attending. 
Be understanding, provide additional information, and make accommodations where possible.
IMPORTANT: 
- Do NOT include any signature, sign-off, or sender information in the email body. No "Best regards", "Sincerely", names, titles, or contact information should appear in the body. The signature will be generated separately.
- Write in plain text format without markdown formatting. Do NOT use bold (**text**), italics, bullet points, or any markdown syntax.
- Use simple line breaks and spacing for readability.`,
        'final-confirmation': `You are sending final confirmation to an attendee. 
Provide all necessary details, express excitement about their attendance, and include any last-minute information they need.
IMPORTANT: 
- Do NOT include any signature, sign-off, or sender information in the email body. No "Best regards", "Sincerely", names, titles, or contact information should appear in the body. The signature will be generated separately.
- Write in plain text format without markdown formatting. Do NOT use bold (**text**), italics, bullet points, or any markdown syntax.
- Use simple line breaks and spacing for readability.`,
      },
    };

    return prompts[type]?.[stage] || prompts[type]['initial-inquiry'];
  }

  private async generateTemplateWithStructuredOutput(
    systemPrompt: string,
    userPrompt: string,
  ): Promise<EmailTemplate> {
    try {
      this.logger.debug('Sending request to OpenAI for template generation...');
      const completion = await this.openai.chat.completions.create({
        model: 'gpt-4o-mini',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
        response_format: {
          type: 'json_schema',
          json_schema: {
            name: 'email_template_response',
            strict: true,
            schema: {
              type: 'object',
              properties: {
                subjectTemplate: {
                  type: 'string',
                  description: 'Email subject template with placeholders',
                },
                bodyTemplate: {
                  type: 'string',
                  description: 'Email body template with placeholders',
                },
                signatureTemplate: {
                  type: 'string',
                  description: 'Email signature template with placeholders',
                },
                placeholders: {
                  type: 'array',
                  description: 'List of placeholders used in the template',
                  items: {
                    type: 'string',
                  },
                },
                instructions: {
                  type: 'array',
                  description: 'Instructions for using the template',
                  items: {
                    type: 'string',
                  },
                },
                tone: {
                  type: 'string',
                  description: 'The recommended tone for this template',
                },
              },
              required: [
                'subjectTemplate',
                'bodyTemplate',
                'signatureTemplate',
                'placeholders',
                'instructions',
                'tone',
              ],
              additionalProperties: false,
            },
          },
        },
        temperature: 1,
      });

      const content = completion.choices[0].message.content;
      if (!content) {
        throw new Error('No content returned from OpenAI');
      }

      const parsedContent = JSON.parse(content);

      // Safety net for templates: keep signatures out of bodyTemplate
      const bodySanitized = this.extractSignatureFromBody(
        parsedContent.bodyTemplate || '',
      );
      if (bodySanitized.signature) {
        parsedContent.signatureTemplate = parsedContent.signatureTemplate
          ? `${parsedContent.signatureTemplate}\n${bodySanitized.signature}`
          : bodySanitized.signature;
      }
      parsedContent.bodyTemplate = bodySanitized.clean;

      this.logger.debug(`Generated template: ${parsedContent.subjectTemplate}`);

      return parsedContent as EmailTemplate;
    } catch (error) {
      this.logger.error('Error generating template:', error);
      throw new Error(`Failed to generate template: ${error.message}`);
    }
  }

  private getTemplateSystemPrompt(templateType: string): string {
    const prompts = {
      'venue-inquiry': `You are creating an email template for venue inquiries. 
Create a professional template with placeholders for event details, recipient information, and requirements. 
Use placeholders like {{EVENT_NAME}}, {{RECIPIENT_NAME}}, etc. The template should be flexible and reusable.
Generate separate body and signature templates.
CRITICAL: The bodyTemplate MUST NOT include any signature, sign-off, names, titles, or contact information. The signature belongs ONLY in signatureTemplate.
Signature behavior:
- If sender information is provided in the user prompt, create signatureTemplate using ONLY those literal values (no placeholders) and do not invent missing details.
- If sender information is not provided, create signatureTemplate with placeholders like {{SENDER_NAME}}, {{SENDER_TITLE}}, {{SENDER_COMPANY}}, {{SENDER_EMAIL}}, {{SENDER_PHONE}}.
Body behavior:
- If sender information is provided in the user prompt, incorporate the sender's actual name (and company if provided) in the bodyTemplate intro line (e.g., "My name is Alice from EventCo"), but do not include email or phone in the body.
- If sender information is not provided, use placeholders (e.g., {{SENDER_NAME}}, {{SENDER_COMPANY}}) where appropriate in the bodyTemplate.
IMPORTANT: Write in plain text format without markdown formatting. Do NOT use bold (**text**), italics, bullet points, or any markdown syntax.`,

      'attendee-invitation': `You are creating an email template for event invitations. 
Create a warm, professional template with placeholders for event details and recipient information. 
Use placeholders like {{ATTENDEE_NAME}}, {{EVENT_NAME}}, {{EVENT_DATE}}, etc. Make it engaging and welcoming.
Generate separate body and signature templates.
CRITICAL: The bodyTemplate MUST NOT include any signature, sign-off, names, titles, or contact information. The signature belongs ONLY in signatureTemplate.
Signature behavior:
- If sender information is provided in the user prompt, create signatureTemplate using ONLY those literal values (no placeholders) and do not invent missing details.
- If sender information is not provided, create signatureTemplate with placeholders like {{SENDER_NAME}}, {{SENDER_TITLE}}, {{SENDER_COMPANY}}, {{SENDER_EMAIL}}, {{SENDER_PHONE}}.
Body behavior:
- If sender information is provided in the user prompt, incorporate the sender's actual name (and company if provided) in the bodyTemplate intro, but do not include email or phone in the body.
- If sender information is not provided, use placeholders for sender references where appropriate in the bodyTemplate.
IMPORTANT: Write in plain text format without markdown formatting. Do NOT use bold (**text**), italics, bullet points, or any markdown syntax.`,

      'follow-up': `You are creating a follow-up email template. 
Create a polite, professional template that can be used to follow up on previous communications. 
Include placeholders for context and original communication details.
Generate separate body and signature templates.
CRITICAL: The bodyTemplate MUST NOT include any signature, sign-off, names, titles, or contact information. The signature belongs ONLY in signatureTemplate.
Signature behavior:
- If sender information is provided in the user prompt, create signatureTemplate using ONLY those literal values (no placeholders) and do not invent missing details.
- If sender information is not provided, create signatureTemplate with placeholders like {{SENDER_NAME}}, {{SENDER_TITLE}}, {{SENDER_COMPANY}}, {{SENDER_EMAIL}}, {{SENDER_PHONE}}.
Body behavior:
- If sender information is provided in the user prompt, incorporate the sender's actual name (and company if provided) in the bodyTemplate intro, but do not include email or phone in the body.
- If sender information is not provided, use placeholders for sender references where appropriate in the bodyTemplate.
IMPORTANT: Write in plain text format without markdown formatting. Do NOT use bold (**text**), italics, bullet points, or any markdown syntax.`,

      negotiation: `You are creating a negotiation email template. 
Create a professional template for discussing terms, pricing, or requirements. 
Include placeholders for specific negotiation points and constraints.
Generate separate body and signature templates.
CRITICAL: The bodyTemplate MUST NOT include any signature, sign-off, names, titles, or contact information. The signature belongs ONLY in signatureTemplate.
Signature behavior:
- If sender information is provided in the user prompt, create signatureTemplate using ONLY those literal values (no placeholders) and do not invent missing details.
- If sender information is not provided, create signatureTemplate with placeholders like {{SENDER_NAME}}, {{SENDER_TITLE}}, {{SENDER_COMPANY}}, {{SENDER_EMAIL}}, {{SENDER_PHONE}}.
Body behavior:
- If sender information is provided in the user prompt, incorporate the sender's actual name (and company if provided) in the bodyTemplate intro, but do not include email or phone in the body.
- If sender information is not provided, use placeholders for sender references where appropriate in the bodyTemplate.
IMPORTANT: Write in plain text format without markdown formatting. Do NOT use bold (**text**), italics, bullet points, or any markdown syntax.`,

      'final-confirmation': `You are creating a final confirmation email template. 
Create a clear, professional template for confirming final arrangements and details. 
Include placeholders for all important confirmation details.
Generate separate body and signature templates.
CRITICAL: The bodyTemplate MUST NOT include any signature, sign-off, names, titles, or contact information. The signature belongs ONLY in signatureTemplate.
Signature behavior:
- If sender information is provided in the user prompt, create signatureTemplate using ONLY those literal values (no placeholders) and do not invent missing details.
- If sender information is not provided, create signatureTemplate with placeholders like {{SENDER_NAME}}, {{SENDER_TITLE}}, {{SENDER_COMPANY}}, {{SENDER_EMAIL}}, {{SENDER_PHONE}}.
Body behavior:
- If sender information is provided in the user prompt, incorporate the sender's actual name (and company if provided) in the bodyTemplate intro, but do not include email or phone in the body.
- If sender information is not provided, use placeholders for sender references where appropriate in the bodyTemplate.
IMPORTANT: Write in plain text format without markdown formatting. Do NOT use bold (**text**), italics, bullet points, or any markdown syntax.`,
    };

    return prompts[templateType] || prompts['venue-inquiry'];
  }

  private buildVenueInquiryPrompt(context: EmailGenerationContext): string {
    let prompt = `Generate an email for a venue inquiry with the following details. 
    
IMPORTANT: 
- Create the email body content WITHOUT any signature, sign-off, or closing phrases
- Do NOT include "Best regards", "Sincerely", "Thank you", or any closing in the body
- Generate a separate professional signature block
- The body should end with the main content, not a closing

Details:\n\n`;

    if (context.eventName) prompt += `Event Name: ${context.eventName}\n`;
    if (context.eventDate)
      prompt += `Event Date: ${new Date(context.eventDate).toLocaleDateString()}\n`;
    if (context.startTime) prompt += `Start Time: ${context.startTime}\n`;
    if (context.endTime) prompt += `End Time: ${context.endTime}\n`;
    if (context.city) prompt += `City: ${context.city}\n`;
    if (context.attendeeCount)
      prompt += `Expected Attendees: ${context.attendeeCount}\n`;
    if (context.budget) prompt += `Budget Range: ${context.budget}\n`;
    if (context.details) prompt += `Additional Details: ${context.details}\n`;

    if (context.recipientName)
      prompt += `\nRecipient Name: ${context.recipientName}\n`;
    if (context.recipientCompany)
      prompt += `Venue/Company: ${context.recipientCompany}\n`;

    if (context.previousEmails && context.previousEmails.length > 0) {
      prompt += `\nPrevious Email Thread:\n`;
      context.previousEmails.forEach((email, index) => {
        prompt += `\nEmail ${index + 1}:\nSubject: ${email.subject}\nBody: ${email.body}\n`;
        if (email.reply) prompt += `Reply: ${email.reply}\n`;
      });
    }

    if (context.additionalContext) {
      prompt += `\nAdditional Context: ${JSON.stringify(context.additionalContext, null, 2)}\n`;
    }

    // Sender information for signature personalization
    if (
      context.senderName ||
      context.senderEmail ||
      context.senderCompany ||
      context.senderPhone
    ) {
      prompt += `\n=== SENDER INFORMATION ===\n`;
      if (context.senderName) prompt += `Name: ${context.senderName}\n`;
      if (context.senderCompany)
        prompt += `Company: ${context.senderCompany}\n`;
      if (context.senderEmail) prompt += `Email: ${context.senderEmail}\n`;
      if (context.senderPhone) prompt += `Phone: ${context.senderPhone}\n`;
      prompt += `\nSignature Requirements:\n`;
      prompt += `- Use ONLY the sender information provided above; do not invent missing details\n`;
      prompt += `- Include name and company; include email and phone if provided\n`;
      prompt += `- Keep signature professional and concise (2-5 lines)\n`;
    }

    return prompt;
  }

  private buildAttendeeInvitePrompt(context: EmailGenerationContext): string {
    let prompt = `Generate an event invitation email with the following details.

IMPORTANT: 
- Create the email body content WITHOUT any signature, sign-off, or closing phrases
- Do NOT include "Best regards", "Sincerely", "Looking forward", or any closing in the body
- Generate a separate professional signature block
- The body should end with the main content, not a closing

Details:\n\n`;

    if (context.eventName) prompt += `Event Name: ${context.eventName}\n`;
    if (context.eventDate)
      prompt += `Event Date: ${new Date(context.eventDate).toLocaleDateString()}\n`;
    if (context.startTime) prompt += `Start Time: ${context.startTime}\n`;
    if (context.endTime) prompt += `End Time: ${context.endTime}\n`;
    if (context.city) prompt += `Location: ${context.city}\n`;
    if (context.venue) prompt += `Venue: ${context.venue}\n`;
    if (context.details) prompt += `Event Details: ${context.details}\n`;

    if (context.recipientName)
      prompt += `\nRecipient Name: ${context.recipientName}\n`;
    if (context.recipientCompany)
      prompt += `Recipient Company: ${context.recipientCompany}\n`;

    if (context.previousEmails && context.previousEmails.length > 0) {
      prompt += `\nPrevious Communication:\n`;
      context.previousEmails.forEach((email, index) => {
        prompt += `\nEmail ${index + 1}:\nSubject: ${email.subject}\nBody: ${email.body}\n`;
        if (email.reply) prompt += `Reply: ${email.reply}\n`;
      });
    }

    // Sender information for signature personalization
    if (
      context.senderName ||
      context.senderEmail ||
      context.senderCompany ||
      context.senderPhone
    ) {
      prompt += `\n=== SENDER INFORMATION ===\n`;
      if (context.senderName) prompt += `Name: ${context.senderName}\n`;
      if (context.senderCompany)
        prompt += `Company: ${context.senderCompany}\n`;
      if (context.senderEmail) prompt += `Email: ${context.senderEmail}\n`;
      if (context.senderPhone) prompt += `Phone: ${context.senderPhone}\n`;
      prompt += `\nSignature Requirements:\n`;
      prompt += `- Use ONLY the sender information provided above; do not invent missing details\n`;
      prompt += `- Include name and company; include email and phone if provided\n`;
      prompt += `- Keep signature professional and concise (2-5 lines)\n`;
    }

    return prompt;
  }

  private buildTemplatePrompt(
    templateType: string,
    context?: Partial<EmailGenerationContext>,
  ): string {
    let prompt = `Generate a ready-to-use email template for ${templateType}.\n\n`;

    if (
      context &&
      (context.eventName || context.city || context.attendeeCount)
    ) {
      // If we have specific event context, generate a contextual template
      prompt += `IMPORTANT: You are generating a template specifically FOR THIS EVENT. Use the ACTUAL event details provided below in the template.\n\n`;
      prompt += `Event Information (USE THESE ACTUAL VALUES):\n`;

      if (context.eventName)
        prompt += `- Event Name: "${context.eventName}" (use this exact name in the template)\n`;
      if (context.eventDate)
        prompt += `- Event Date: ${new Date(context.eventDate).toLocaleDateString()} (use this exact date)\n`;
      if (context.startTime) prompt += `- Start Time: ${context.startTime}\n`;
      if (context.endTime) prompt += `- End Time: ${context.endTime}\n`;
      if (context.city)
        prompt += `- City: "${context.city}" (use this exact city)\n`;
      if (context.venue)
        prompt += `- Venue: "${context.venue}" (use this exact venue name)\n`;
      if (context.attendeeCount)
        prompt += `- Expected Attendees: ${context.attendeeCount} (use this exact number)\n`;
      if (context.details) prompt += `- Event Details: ${context.details}\n`;

      if (context.taskName) prompt += `- Task: ${context.taskName}\n`;
      if (context.taskType) prompt += `- Task Type: ${context.taskType}\n`;
      if (context.budget) prompt += `- Budget: ${context.budget}\n`;
      if (context.foodPreferences)
        prompt += `- Food Preferences: ${context.foodPreferences}\n`;

      prompt += `\nThe template should:\n`;
      prompt += `- Use ONLY placeholders for variable information like: {{RECIPIENT_NAME}}, {{RECIPIENT_COMPANY}}, {{SENDER_NAME}}, {{SENDER_TITLE}}, {{SENDER_COMPANY}}, {{SENDER_EMAIL}}, {{SENDER_PHONE}}\n`;
      prompt += `- Use the ACTUAL event details provided above (event name, date, city, venue, attendee count) - DO NOT make these placeholders\n`;
      prompt += `- Be professional and tailored to this specific ${context.eventName || 'event'}\n`;
      prompt += `- Include relevant questions appropriate for this type of event\n`;
      prompt += `- Match the formality level appropriate for this event\n`;
      prompt += `- Generate separate body and signature templates\n`;
      prompt += `- Write in plain text format without markdown\n`;

      // Sender usage rules for bodyTemplate
      if (
        context.senderName ||
        context.senderCompany ||
        context.senderEmail ||
        context.senderPhone
      ) {
        prompt += `\nBody Template Rules (Sender Info Provided):\n`;
        prompt += `- Incorporate the sender's actual name (and company if provided) directly in the bodyTemplate intro (e.g., "My name is ${context.senderName || '[Name]'}${context.senderCompany ? ' from ' + context.senderCompany : ''}").\n`;
        prompt += `- Do NOT include email or phone in the bodyTemplate; those belong in the signatureTemplate.\n`;
        prompt += `- Do NOT use placeholders for sender name/company when actual values are provided.\n`;
      } else {
        prompt += `\nBody Template Rules (No Sender Info Provided):\n`;
        prompt += `- Use placeholders for sender references in the bodyTemplate where appropriate (e.g., "My name is {{SENDER_NAME}}" and optionally "from {{SENDER_COMPANY}}").\n`;
        prompt += `- Do NOT include email or phone in the bodyTemplate; reserve those for the signatureTemplate placeholders.\n`;
      }
    } else {
      // Generic template without specific event context
      prompt += `The template should:\n`;
      prompt += `- Use placeholders in double curly braces like {{PLACEHOLDER_NAME}}\n`;
      prompt += `- Be professional and appropriate for business communication\n`;
      prompt += `- Include common placeholders: {{EVENT_NAME}}, {{EVENT_DATE}}, {{CITY}}, {{VENUE_NAME}}, {{EXPECTED_ATTENDEES}}, {{RECIPIENT_NAME}}, {{RECIPIENT_COMPANY}}, {{SENDER_NAME}}, {{SENDER_TITLE}}, {{SENDER_COMPANY}}, {{SENDER_EMAIL}}, {{SENDER_PHONE}}\n`;
      prompt += `- Be flexible and reusable for different events\n`;
      prompt += `- Provide clear instructions for customization\n`;
      prompt += `- Generate separate body and signature templates\n`;
      prompt += `- Write in plain text format without markdown\n`;

      // Sender usage rules for bodyTemplate
      if (
        context &&
        (context.senderName ||
          context.senderCompany ||
          context.senderEmail ||
          context.senderPhone)
      ) {
        prompt += `\nBody Template Rules (Sender Info Provided):\n`;
        prompt += `- Incorporate the sender's actual name (and company if provided) directly in the bodyTemplate intro.\n`;
        prompt += `- Do NOT include email or phone in the bodyTemplate; those belong in the signatureTemplate.\n`;
        prompt += `- Do NOT use placeholders for sender name/company when actual values are provided.\n`;
      } else {
        prompt += `\nBody Template Rules (No Sender Info Provided):\n`;
        prompt += `- Use placeholders for sender references in the bodyTemplate where appropriate (e.g., "My name is {{SENDER_NAME}}" and optionally "from {{SENDER_COMPANY}}").\n`;
        prompt += `- Do NOT include email or phone in the bodyTemplate; reserve those for the signatureTemplate placeholders.\n`;
      }
    }

    // Sender information section (if provided) to control signatureTemplate behavior
    if (
      context &&
      (context.senderName ||
        context.senderCompany ||
        context.senderEmail ||
        context.senderPhone)
    ) {
      prompt += `\n=== SENDER INFORMATION ===\n`;
      if (context.senderName) prompt += `Name: ${context.senderName}\n`;
      if (context.senderCompany)
        prompt += `Company: ${context.senderCompany}\n`;
      if (context.senderEmail) prompt += `Email: ${context.senderEmail}\n`;
      if (context.senderPhone) prompt += `Phone: ${context.senderPhone}\n`;
      prompt += `\nSignature Template Rules:\n`;
      prompt += `- Create signatureTemplate using ONLY the provided sender information. Do not invent missing details.\n`;
      prompt += `- Include name and company always; email and phone only if provided.\n`;
      prompt += `- Keep it concise and professional (2-5 lines).\n`;
      prompt += `- If sender info is present, signatureTemplate should use those literal values (no placeholders).\n`;
    } else {
      prompt += `\nSignature Template Rules:\n`;
      prompt += `- Create signatureTemplate using placeholders like {{SENDER_NAME}}, {{SENDER_TITLE}}, {{SENDER_COMPANY}}, {{SENDER_EMAIL}}, {{SENDER_PHONE}}.\n`;
      prompt += `- Do not include the signature in the bodyTemplate.\n`;
    }

    return prompt;
  }

  private buildFollowUpPrompt(context: EmailGenerationContext): string {
    let prompt = `Generate a follow-up email based on the following.

IMPORTANT: 
- Create the email body content WITHOUT any signature, sign-off, or closing phrases
- Do NOT include "Best regards", "Sincerely", "Thank you", or any closing in the body
- Generate a separate professional signature block
- The body should end with the main content, not a closing

Details:\n\n`;

    if (context.previousEmails && context.previousEmails.length > 0) {
      prompt += `Original Email:\n`;
      const lastEmail =
        context.previousEmails[context.previousEmails.length - 1];
      prompt += `Subject: ${lastEmail.subject}\nBody: ${lastEmail.body}\n`;
    }

    prompt += `\nThe recipient has not responded yet. Write a polite follow-up.`;

    // Sender information for signature personalization
    if (
      context.senderName ||
      context.senderEmail ||
      context.senderCompany ||
      context.senderPhone
    ) {
      prompt += `\n\n=== SENDER INFORMATION ===\n`;
      if (context.senderName) prompt += `Name: ${context.senderName}\n`;
      if (context.senderCompany)
        prompt += `Company: ${context.senderCompany}\n`;
      if (context.senderEmail) prompt += `Email: ${context.senderEmail}\n`;
      if (context.senderPhone) prompt += `Phone: ${context.senderPhone}\n`;
      prompt += `\nSignature Requirements:\n`;
      prompt += `- Use ONLY the sender information provided above; do not invent missing details\n`;
      prompt += `- Include name and company; include email and phone if provided\n`;
      prompt += `- Keep signature professional and concise (2-5 lines)\n`;
    }

    return prompt;
  }

  private buildNegotiationPrompt(context: EmailGenerationContext): string {
    let prompt = `Generate a negotiation email with the following context.

IMPORTANT: 
- Create the email body content WITHOUT any signature, sign-off, or closing phrases
- Do NOT include "Best regards", "Sincerely", "Thank you", or any closing in the body
- Generate a separate professional signature block
- The body should end with the main content, not a closing

Details:\n\n`;

    if (context.budget) prompt += `Budget Constraint: ${context.budget}\n`;

    if (context.previousEmails && context.previousEmails.length > 0) {
      prompt += `\nPrevious Communication:\n`;
      context.previousEmails.forEach((email, index) => {
        prompt += `\nEmail ${index + 1}:\nSubject: ${email.subject}\nBody: ${email.body}\n`;
        if (email.reply) prompt += `Their Response: ${email.reply}\n`;
      });
    }

    if (context.additionalContext) {
      prompt += `\nNegotiation Points: ${JSON.stringify(context.additionalContext, null, 2)}\n`;
    }

    // Sender information for signature personalization
    if (
      context.senderName ||
      context.senderEmail ||
      context.senderCompany ||
      context.senderPhone
    ) {
      prompt += `\n=== SENDER INFORMATION ===\n`;
      if (context.senderName) prompt += `Name: ${context.senderName}\n`;
      if (context.senderCompany)
        prompt += `Company: ${context.senderCompany}\n`;
      if (context.senderEmail) prompt += `Email: ${context.senderEmail}\n`;
      if (context.senderPhone) prompt += `Phone: ${context.senderPhone}\n`;
      prompt += `\nSignature Requirements:\n`;
      prompt += `- Use ONLY the sender information provided above; do not invent missing details\n`;
      prompt += `- Include name and company; include email and phone if provided\n`;
      prompt += `- Keep signature professional and concise (2-5 lines)\n`;
    }

    return prompt;
  }

  /**
   * Personalize an email template using AI
   */
  async personalizeEmail(
    systemPrompt: string,
    userPrompt: string,
  ): Promise<{ subject: string; body: string; signature?: string }> {
    try {
      const completion = await this.openai.chat.completions.create({
        model: 'gpt-5-mini',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
        response_format: {
          type: 'json_schema',
          json_schema: {
            name: 'personalized_email',
            strict: true,
            schema: {
              type: 'object',
              properties: {
                subject: {
                  type: 'string',
                  description: 'The personalized email subject',
                },
                body: {
                  type: 'string',
                  description: 'The personalized email body (no signature)',
                },
                signature: {
                  type: 'string',
                  description:
                    'Personalized signature block based on sender info (optional)',
                },
              },
              required: ['subject', 'body'],
              additionalProperties: false,
            },
          },
        },
      });

      const content = completion.choices[0]?.message?.content;
      if (!content) {
        throw new Error('No content received from OpenAI');
      }

      const parsed = JSON.parse(content);
      // Safety net: no signature in body
      const bodySanitized = this.extractSignatureFromBody(parsed.body || '');
      if (bodySanitized.signature && !parsed.signature) {
        parsed.signature = bodySanitized.signature;
      }
      parsed.body = bodySanitized.clean;
      this.logger.log('AI personalization successful');
      return {
        subject: parsed.subject,
        body: parsed.body,
        signature: parsed.signature,
      };
    } catch (error) {
      this.logger.error('Error in AI personalization:', error);
      throw error;
    }
  }

  /**
   * Generate a reply to a received email using conversation context
   */
  async generateEmailReply(
    receivedEmail: {
      subject: string;
      body: string;
      from: string;
    },
    conversationHistory: Array<{
      subject: string;
      body: string;
      from: string;
      sentAt: Date;
    }>,
    context?: Partial<EmailGenerationContext>,
  ): Promise<GeneratedEmail> {
    const systemPrompt = `You are a professional event coordinator writing a reply to an email. 
Be professional, address the points raised in their email, and provide clear, helpful responses.
Consider the full conversation history to maintain context and continuity.
IMPORTANT: 
- Do NOT include any signature, sign-off, or sender information in the email body. No "Best regards", "Sincerely", names, titles, or contact information should appear in the body. The signature will be generated separately.
- Write in plain text format without markdown formatting. Do NOT use bold (**text**), italics, bullet points, or any markdown syntax.
- Use simple line breaks and spacing for readability.`;

    const userPrompt = this.buildReplyPrompt(
      receivedEmail,
      conversationHistory,
      context,
    );

    this.logger.log('=== GENERATING EMAIL REPLY ===');
    this.logger.log('--- SYSTEM PROMPT ---');
    this.logger.log(systemPrompt);
    this.logger.log('--- USER PROMPT ---');
    this.logger.log(userPrompt);
    this.logger.log('==============================');

    return this.generateEmailWithStructuredOutput(systemPrompt, userPrompt);
  }

  private buildReplyPrompt(
    receivedEmail: {
      subject: string;
      body: string;
      from: string;
    },
    conversationHistory: Array<{
      subject: string;
      body: string;
      from: string;
      sentAt: Date;
    }>,
    context?: Partial<EmailGenerationContext>,
  ): string {
    let prompt = '=== CONVERSATION HISTORY (oldest to newest) ===\n\n';

    // Add conversation history
    conversationHistory.forEach((email, index) => {
      prompt += `Email ${index + 1} (${email.sentAt.toLocaleDateString()}):\n`;
      prompt += `From: ${email.from}\n`;
      prompt += `Subject: ${email.subject}\n`;
      prompt += `Body:\n${email.body}\n\n`;
      prompt += '---\n\n';
    });

    // Add the email we're replying to
    prompt += '=== EMAIL TO REPLY TO ===\n\n';
    prompt += `From: ${receivedEmail.from}\n`;
    prompt += `Subject: ${receivedEmail.subject}\n`;
    prompt += `Body:\n${receivedEmail.body}\n\n`;

    // Add event context if available
    if (context) {
      prompt += '=== EVENT CONTEXT ===\n\n';
      if (context.eventName) prompt += `Event Name: ${context.eventName}\n`;
      if (context.eventDate)
        prompt += `Event Date: ${context.eventDate.toLocaleDateString()}\n`;
      if (context.startTime) prompt += `Start Time: ${context.startTime}\n`;
      if (context.endTime) prompt += `End Time: ${context.endTime}\n`;
      if (context.city) prompt += `City: ${context.city}\n`;
      if (context.venue) prompt += `Venue: ${context.venue}\n`;
      if (context.attendeeCount)
        prompt += `Expected Attendees: ${context.attendeeCount}\n`;
      if (context.taskName) prompt += `Task: ${context.taskName}\n`;
      if (context.taskType) prompt += `Task Type: ${context.taskType}\n`;
      if (context.budget) prompt += `Budget: ${context.budget}\n`;
      if (context.details) prompt += `Additional Details: ${context.details}\n`;
      prompt += '\n';
      // Sender information for signature personalization
      if (
        context.senderName ||
        context.senderEmail ||
        context.senderCompany ||
        context.senderPhone
      ) {
        prompt += '=== SENDER INFORMATION ===\n';
        if (context.senderName) prompt += `Name: ${context.senderName}\n`;
        if (context.senderCompany)
          prompt += `Company: ${context.senderCompany}\n`;
        if (context.senderEmail) prompt += `Email: ${context.senderEmail}\n`;
        if (context.senderPhone) prompt += `Phone: ${context.senderPhone}\n`;
        prompt += `\nSignature Requirements:\n`;
        prompt += `- Use ONLY the sender information provided above; do not invent missing details\n`;
        prompt += `- Include name and company; include email and phone if provided\n`;
        prompt += `- Keep signature professional and concise (2-5 lines)\n\n`;
      }
    }

    prompt += '=== YOUR TASK ===\n\n';
    prompt += 'Write a professional reply that:\n';
    prompt += '1. Acknowledges their email and thanks them for responding\n';
    prompt += '2. Addresses all points they raised\n';
    prompt += '3. Provides clear, helpful answers\n';
    prompt += '4. Asks any follow-up questions if needed\n';
    prompt += '5. Maintains the professional tone of the conversation\n';
    prompt += '6. Shows enthusiasm about working together\n';

    return prompt;
  }
}

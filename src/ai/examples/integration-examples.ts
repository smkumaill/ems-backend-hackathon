/**
 * AI Chatbot Integration Examples
 * 
 * This file demonstrates how to integrate the AI chatbot module
 * with different parts of the EMS application.
 */

import { Injectable } from '@nestjs/common';
import { AiService } from '../ai.service';
import { ConversationContext, AgentAction } from '../dto';

@Injectable()
export class AiIntegrationExamples {
  constructor(private readonly aiService: AiService) {}

  /**
   * Example 1: Email Context - Help user compose an email
   */
  async emailCompositionHelper(userId: string, emailId: string) {
    // Create conversation with email context
    const conversation = await this.aiService.createConversation(userId, {
      title: 'Email Composition Help',
      context: ConversationContext.EMAIL,
      contextId: emailId,
      metadata: {
        purpose: 'email-composition',
      },
    });

    // Send initial message
    const response = await this.aiService.sendMessage(userId, {
      content: 'Help me write a professional follow-up email for a venue inquiry',
      conversationId: conversation.id,
      enabledActions: [AgentAction.CREATE_EMAIL, AgentAction.GENERATE_TEMPLATE],
      context: {
        emailType: 'follow-up',
        tone: 'professional',
      },
    });

    return { conversation, response };
  }

  /**
   * Example 2: Workflow Management - Update workflow with AI assistance
   */
  async workflowAssistant(userId: string, workflowId: string) {
    const response = await this.aiService.sendMessage(userId, {
      content: `Analyze my workflow ${workflowId} and suggest improvements`,
      enabledActions: [AgentAction.UPDATE_WORKFLOW, AgentAction.ANALYZE_DATA],
      context: {
        workflowId,
        requestType: 'optimization',
      },
    });

    return response;
  }

  /**
   * Example 3: Contact Search - AI-powered contact finder
   */
  async intelligentContactSearch(userId: string, query: string) {
    const response = await this.aiService.sendMessage(userId, {
      content: query, // e.g., "Find all venue managers in New York"
      enabledActions: [AgentAction.SEARCH_CONTACTS],
      context: {
        searchType: 'semantic',
      },
    });

    return response;
  }

  /**
   * Example 4: Event Scheduling - Schedule events with natural language
   */
  async naturalLanguageScheduling(userId: string, eventDetails: string) {
    const conversation = await this.aiService.createConversation(userId, {
      title: 'Event Scheduling',
      context: ConversationContext.EVENT,
    });

    const response = await this.aiService.sendMessage(userId, {
      content: eventDetails, // e.g., "Schedule a venue visit next Tuesday at 2pm"
      conversationId: conversation.id,
      enabledActions: [AgentAction.SCHEDULE_EVENT, AgentAction.SEARCH_CONTACTS],
    });

    return { conversation, response };
  }

  /**
   * Example 5: Dashboard Analytics - Get insights about data
   */
  async dashboardInsights(userId: string) {
    const response = await this.aiService.sendMessage(userId, {
      content: 'What are my top performing email campaigns this month?',
      enabledActions: [AgentAction.ANALYZE_DATA],
      context: {
        timeframe: 'month',
        metricType: 'email-performance',
      },
    });

    return response;
  }

  /**
   * Example 6: Multi-turn Conversation - Maintaining context
   */
  async multiTurnConversation(userId: string) {
    // First message
    const conv = await this.aiService.createConversation(userId, {
      title: 'Campaign Planning',
      context: ConversationContext.GENERAL,
    });

    const msg1 = await this.aiService.sendMessage(userId, {
      content: 'I want to plan an email campaign for venue inquiries',
      conversationId: conv.id,
    });

    // Follow-up message (AI maintains context)
    const msg2 = await this.aiService.sendMessage(userId, {
      content: 'Make it targeted to venues in California',
      conversationId: conv.id,
      enabledActions: [AgentAction.SEARCH_CONTACTS, AgentAction.CREATE_EMAIL],
    });

    // Another follow-up
    const msg3 = await this.aiService.sendMessage(userId, {
      content: 'Schedule it for next Monday',
      conversationId: conv.id,
      enabledActions: [AgentAction.SCHEDULE_EVENT],
    });

    return { conversation: conv, messages: [msg1, msg2, msg3] };
  }

  /**
   * Example 7: Context-Aware Templates
   */
  async generateContextualTemplate(
    userId: string,
    workflowId: string,
    stageId: string,
  ) {
    const response = await this.aiService.sendMessage(userId, {
      content: 'Generate an email template for this workflow stage',
      enabledActions: [AgentAction.GENERATE_TEMPLATE],
      context: {
        workflowId,
        stageId,
        templateType: 'email',
      },
    });

    return response;
  }

  /**
   * Example 8: Retrieve Conversation History
   */
  async loadConversationHistory(userId: string, conversationId: string) {
    const history = await this.aiService.getConversationHistory(
      userId,
      conversationId,
      { limit: 50 },
    );

    return history;
  }

  /**
   * Example 9: List All User Conversations
   */
  async getUserConversationList(userId: string) {
    const conversations = await this.aiService.getUserConversations(userId);
    return conversations;
  }

  /**
   * Example 10: Archive Old Conversations
   */
  async cleanupOldConversations(userId: string, conversationId: string) {
    const result = await this.aiService.archiveConversation(
      userId,
      conversationId,
    );
    return result;
  }
}

/**
 * Frontend Integration Example (TypeScript/React)
 */
export const frontendExample = `
// React Hook for AI Chat
import { useState } from 'react';

export function useAiChat(conversationId?: string) {
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);

  const sendMessage = async (content: string, enabledActions?: string[]) => {
    setLoading(true);
    
    try {
      const response = await fetch('/ai/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer ' + getAuthToken(),
        },
        body: JSON.stringify({
          content,
          conversationId,
          enabledActions,
        }),
      });

      const data = await response.json();
      setMessages(prev => [...prev, 
        { role: 'user', content },
        { role: 'assistant', content: data.content, toolCalls: data.toolCalls }
      ]);
      
      return data;
    } catch (error) {
      console.error('AI chat error:', error);
    } finally {
      setLoading(false);
    }
  };

  return { messages, sendMessage, loading };
}

// Usage in component
function EmailComposer() {
  const { messages, sendMessage } = useAiChat();

  const handleAskAI = async () => {
    await sendMessage(
      'Help me write a follow-up email',
      ['CREATE_EMAIL', 'GENERATE_TEMPLATE']
    );
  };

  return (
    <div>
      {messages.map((msg, idx) => (
        <div key={idx} className={msg.role}>
          {msg.content}
          {msg.toolCalls?.map(tool => (
            <div>Action: {tool.name}</div>
          ))}
        </div>
      ))}
      <button onClick={handleAskAI}>Ask AI</button>
    </div>
  );
}
`;

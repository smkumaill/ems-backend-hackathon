import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Communication Stage Service
 * Manages the communication stage of email threads
 * 
 * Stages:
 * - AWAITING_REPLY: Waiting for the recipient to respond (we sent an email)
 * - WAITING_FOR_DECISION: All information gathered, waiting for internal decision
 */
@Injectable()
export class CommunicationStageService {
  private readonly logger = new Logger(CommunicationStageService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Update communication stage when we send an email
   * Stage: AWAITING_REPLY
   */
  async markAsAwaitingReply(emailId: string): Promise<void> {
    try {
      await this.prisma.email.update({
        where: { id: emailId },
        data: { communicationStage: 'AWAITING_REPLY' },
      });

      this.logger.log(`📤 Email ${emailId} → AWAITING_REPLY`);
    } catch (error) {
      this.logger.error(`Failed to update stage for email ${emailId}:`, error);
    }
  }

  /**
   * Update communication stage when we receive a reply
   * Determines if we have all information needed
   * - If more info needed → remains AWAITING_REPLY (after we send another question)
   * - If all info gathered → WAITING_FOR_DECISION
   */
  async updateStageAfterReply(
    emailId: string,
    options: {
      allInformationGathered?: boolean;
      aiAnalysis?: {
        hasAllDetails: boolean;
        missingInformation?: string[];
      };
    } = {},
  ): Promise<'AWAITING_REPLY' | 'WAITING_FOR_DECISION'> {
    try {
      // Determine the new stage
      const newStage =
        options.allInformationGathered || options.aiAnalysis?.hasAllDetails
          ? 'WAITING_FOR_DECISION'
          : 'AWAITING_REPLY';

      await this.prisma.email.update({
        where: { id: emailId },
        data: { communicationStage: newStage },
      });

      if (newStage === 'WAITING_FOR_DECISION') {
        this.logger.log(
          `✅ Email ${emailId} → WAITING_FOR_DECISION (all info gathered)`,
        );
      } else {
        this.logger.log(
          `📝 Email ${emailId} → AWAITING_REPLY (more info needed)`,
        );
      }

      return newStage;
    } catch (error) {
      this.logger.error(
        `Failed to update stage after reply for email ${emailId}:`,
        error,
      );
      return 'AWAITING_REPLY';
    }
  }

  /**
   * Mark thread as waiting for decision
   * Used when all information has been gathered from the conversation
   */
  async markAsWaitingForDecision(emailId: string): Promise<void> {
    try {
      await this.prisma.email.update({
        where: { id: emailId },
        data: { communicationStage: 'WAITING_FOR_DECISION' },
      });

      this.logger.log(`✅ Email ${emailId} → WAITING_FOR_DECISION`);
    } catch (error) {
      this.logger.error(
        `Failed to mark email ${emailId} as waiting for decision:`,
        error,
      );
    }
  }

  /**
   * Update all emails in a thread to the same stage
   */
  async updateThreadStage(
    threadId: string,
    stage: 'AWAITING_REPLY' | 'WAITING_FOR_DECISION',
  ): Promise<void> {
    try {
      const result = await this.prisma.email.updateMany({
        where: { gmailThreadId: threadId },
        data: { communicationStage: stage },
      });

      this.logger.log(
        `📧 Updated ${result.count} emails in thread ${threadId} → ${stage}`,
      );
    } catch (error) {
      this.logger.error(
        `Failed to update thread ${threadId} stage:`,
        error,
      );
    }
  }

  /**
   * Get current communication stage of an email/thread
   */
  async getCurrentStage(
    emailId: string,
  ): Promise<'AWAITING_REPLY' | 'WAITING_FOR_DECISION' | null> {
    try {
      const email = await this.prisma.email.findUnique({
        where: { id: emailId },
        select: { communicationStage: true },
      });

      return email?.communicationStage as
        | 'AWAITING_REPLY'
        | 'WAITING_FOR_DECISION'
        | null;
    } catch (error) {
      this.logger.error(`Failed to get stage for email ${emailId}:`, error);
      return null;
    }
  }

  /**
   * Get statistics about communication stages across all emails
   */
  async getStageStatistics(filters?: {
    workflowId?: string;
    eventId?: string;
    taskId?: string;
  }) {
    const where: any = {
      status: 'sent', // Only count sent emails
    };

    if (filters?.workflowId) where.workflowId = filters.workflowId;
    if (filters?.eventId) where.eventId = filters.eventId;
    if (filters?.taskId) where.taskId = filters.taskId;

    const [awaitingReply, waitingForDecision, noStage] = await Promise.all([
      this.prisma.email.count({
        where: { ...where, communicationStage: 'AWAITING_REPLY' },
      }),
      this.prisma.email.count({
        where: { ...where, communicationStage: 'WAITING_FOR_DECISION' },
      }),
      this.prisma.email.count({
        where: { ...where, communicationStage: null },
      }),
    ]);

    return {
      awaitingReply,
      waitingForDecision,
      noStage,
      total: awaitingReply + waitingForDecision + noStage,
    };
  }
}

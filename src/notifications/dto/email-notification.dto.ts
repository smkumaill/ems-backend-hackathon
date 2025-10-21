interface EmailNotificationBase {
  emailId: string;
  threadId: string | null;
  taskId: string | null;
  taskName?: string | null;
  contactId: string | null;
  contactName?: string | null;
  recipientEmail: string;
  subject: string;
  snippet?: string | null;
  receivedAt: string;
  stage?: string | null;
  status: string;
  eventId?: string | null;
  eventName?: string | null;
  workflowId?: string | null;
  workflowName?: string | null;
}

export type EmailNotificationPayload =
  | (EmailNotificationBase & {
      type: 'email.reply.received';
      from: string;
    })
  | (EmailNotificationBase & {
      type: 'email.draft.generated';
      from?: string | null;
      draftMetadata?: {
        generatedByUserId?: string;
        generatedByName?: string | null;
      };
    });

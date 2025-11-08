import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function createTestEmails() {
  try {
    console.log('📧 Creating Test Emails with Different Stages...\n');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

    // Get Muhammad Kumail's user ID
    const userId = '97009675-2f47-4ea0-b9b0-264a2024fa69';
    
    // Get user's first event
    const userEvent = await prisma.eventUser.findFirst({
      where: { userId },
      include: {
        event: true,
      },
    });

    if (!userEvent) {
      console.log('❌ No event found for user. Please run seed files first.');
      return;
    }

    console.log(`✅ Using event: ${userEvent.event.name} (ID: ${userEvent.eventId})\n`);

    // Get first contact for testing
    const contact = await prisma.contact.findFirst({
      where: { userId },
      select: {
        id: true,
        name: true,
        email: true,
      },
    });

    if (!contact) {
      console.log('❌ No contact found. Please run seed files first.');
      return;
    }

    console.log(`✅ Using contact: ${contact.name} (${contact.email})\n`);

    // Create test emails with various stages and statuses
    const testEmails = [
      {
        subject: 'Initial Venue Inquiry - NYC Conference 2025',
        stage: 'initial-inquiry',
        status: 'sent',
        recipientEmail: contact.email,
        recipientName: contact.name,
        recipientType: 'contact',
        body: 'Dear ' + contact.name + ',\n\nWe are interested in booking your venue for our annual conference in 2025. Please let us know your availability.',
        eventId: userEvent.eventId,
        contactId: contact.id,
        sentAt: new Date(),
      },
      {
        subject: 'Follow-up: Venue Booking Discussion',
        stage: 'follow-up',
        status: 'sent',
        recipientEmail: contact.email,
        recipientName: contact.name,
        recipientType: 'contact',
        body: 'Following up on our previous inquiry. Would love to schedule a call to discuss details.',
        eventId: userEvent.eventId,
        contactId: contact.id,
        sentAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000), // 2 days ago
      },
      {
        subject: 'Re: Venue Availability - Contract Discussion',
        stage: 'negotiation',
        status: 'replied',
        recipientEmail: contact.email,
        recipientName: contact.name,
        recipientType: 'contact',
        body: 'Thank you for your response. Let\'s discuss the contract terms and finalize the booking.',
        eventId: userEvent.eventId,
        contactId: contact.id,
        sentAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000), // 5 days ago
        repliedAt: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000), // 4 days ago (they replied!)
      },
      {
        subject: 'Draft: Proposal for Annual Conference Venue',
        stage: 'initial-inquiry',
        status: 'draft',
        recipientEmail: contact.email,
        recipientName: contact.name,
        recipientType: 'contact',
        body: 'This is a draft proposal that needs to be reviewed before sending.',
        eventId: userEvent.eventId,
        contactId: contact.id,
      },
      {
        subject: 'Final Confirmation - Venue Booking Approved',
        stage: 'confirmation',
        status: 'sent',
        recipientEmail: contact.email,
        recipientName: contact.name,
        recipientType: 'contact',
        body: 'This email confirms our venue booking for the dates discussed. Looking forward to working with you!',
        eventId: userEvent.eventId,
        contactId: contact.id,
        sentAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000), // 1 day ago
      },
      {
        subject: 'Reminder: Upcoming Event Details',
        stage: 'reminder',
        status: 'sent',
        recipientEmail: contact.email,
        recipientName: contact.name,
        recipientType: 'contact',
        body: 'Just a friendly reminder about our upcoming event at your venue.',
        eventId: userEvent.eventId,
        contactId: contact.id,
        sentAt: new Date(Date.now() - 12 * 60 * 60 * 1000), // 12 hours ago
      },
      {
        subject: 'Second Follow-up: Catering Requirements',
        stage: 'follow-up',
        status: 'sent',
        recipientEmail: contact.email,
        recipientName: contact.name,
        recipientType: 'contact',
        body: 'Following up again regarding catering arrangements for the event.',
        eventId: userEvent.eventId,
        contactId: contact.id,
        sentAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000), // 3 days ago
      },
      {
        subject: 'Payment Confirmation - Invoice #12345',
        stage: 'confirmation',
        status: 'replied',
        recipientEmail: contact.email,
        recipientName: contact.name,
        recipientType: 'contact',
        body: 'Payment has been processed. Please confirm receipt.',
        eventId: userEvent.eventId,
        contactId: contact.id,
        sentAt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000), // 7 days ago
        repliedAt: new Date(Date.now() - 6 * 24 * 60 * 60 * 1000), // 6 days ago
      },
      {
        subject: 'Failed: Email Delivery Issue',
        stage: 'initial-inquiry',
        status: 'failed',
        recipientEmail: 'invalid@nonexistent-domain-xyz.com',
        recipientName: 'Test Recipient',
        recipientType: 'contact',
        body: 'This email failed to send.',
        eventId: userEvent.eventId,
        sentAt: new Date(Date.now() - 8 * 24 * 60 * 60 * 1000), // 8 days ago
      },
    ];

    console.log(`📝 Creating ${testEmails.length} test emails...\n`);

    let created = 0;
    for (const emailData of testEmails) {
      await prisma.email.create({
        data: emailData as any,
      });
      created++;
      console.log(`   ✅ ${created}. ${emailData.subject} (${emailData.stage} / ${emailData.status})`);
    }

    console.log(`\n✅ Successfully created ${created} test emails!\n`);

    // Show statistics
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
    console.log('📊 EMAIL STATISTICS:\n');

    const totalEmails = await prisma.email.count({
      where: { eventId: userEvent.eventId },
    });

    console.log(`   Total emails in database: ${totalEmails}\n`);

    // Group by stage
    const stageGroups = await prisma.email.groupBy({
      by: ['stage'],
      where: { eventId: userEvent.eventId },
      _count: true,
    });

    console.log('By Stage:');
    stageGroups.forEach(group => {
      console.log(`   - ${group.stage}: ${group._count} emails`);
    });
    console.log('');

    // Group by status
    const statusGroups = await prisma.email.groupBy({
      by: ['status'],
      where: { eventId: userEvent.eventId },
      _count: true,
    });

    console.log('By Status:');
    statusGroups.forEach(group => {
      console.log(`   - ${group.status}: ${group._count} emails`);
    });
    console.log('');

    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
    console.log('✅ Test emails created successfully!\n');
    console.log('💡 Run "npx ts-node test-email-stages.ts" to see the full analysis\n');

  } catch (error) {
    console.error('❌ Error creating test emails:', error);
    throw error;
  } finally {
    await prisma.$disconnect();
  }
}

// Run the script
createTestEmails()
  .then(() => {
    process.exit(0);
  })
  .catch((error) => {
    console.error('Failed:', error);
    process.exit(1);
  });

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function testEmailStages() {
  try {
    console.log('📧 Testing Email Stages...\n');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

    // Get Muhammad Kumail's user ID
    const userId = '97009675-2f47-4ea0-b9b0-264a2024fa69';
    
    // Get user info
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        email: true,
      },
    });

    if (!user) {
      console.log('❌ User not found!');
      return;
    }

    console.log('👤 User Information:');
    console.log(`   Name: ${user.name}`);
    console.log(`   Email: ${user.email}`);
    console.log(`   ID: ${user.id}\n`);

    // Get user's events
    const userEvents = await prisma.eventUser.findMany({
      where: { userId },
      include: {
        event: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    console.log('📅 User Events:');
    console.log(`   Total events: ${userEvents.length}\n`);

    if (userEvents.length === 0) {
      console.log('⚠️  User has no events. Creating a test event...\n');
      
      // Create a test event
      const testEvent = await prisma.event.create({
        data: {
          name: 'Test Event for Email Stages',
          eventDate: new Date('2025-12-01'),
          city: 'New York',
          venue: 'Test Venue',
        },
      });

      // Create event user relationship
      await prisma.eventUser.create({
        data: {
          eventId: testEvent.id,
          userId: userId,
          role: 'owner',
        },
      });

      console.log('✅ Test event created:');
      console.log(`   Event ID: ${testEvent.id}`);
      console.log(`   Event Name: ${testEvent.name}\n`);

      userEvents.push({
        eventId: testEvent.id,
        userId: userId,
        role: 'owner',
        createdAt: new Date(),
        event: testEvent,
      } as any);
    }

    const eventIds = userEvents.map(e => e.eventId);

    // Get all emails for the user's events
    const emails = await prisma.email.findMany({
      where: {
        eventId: { in: eventIds },
      },
      select: {
        id: true,
        subject: true,
        stage: true,
        status: true,
        recipientEmail: true,
        recipientName: true,
        sentAt: true,
        repliedAt: true,
        createdAt: true,
        event: {
          select: {
            name: true,
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    });

    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
    console.log('📧 EMAIL STATISTICS:\n');
    console.log(`   Total emails: ${emails.length}\n`);

    if (emails.length === 0) {
      console.log('⚠️  No emails found. Let\'s create some test emails...\n');
      await createTestEmails(eventIds[0]);
      
      // Fetch emails again
      const newEmails = await prisma.email.findMany({
        where: {
          eventId: { in: eventIds },
        },
        select: {
          id: true,
          subject: true,
          stage: true,
          status: true,
          recipientEmail: true,
          recipientName: true,
          sentAt: true,
          repliedAt: true,
          createdAt: true,
          event: {
            select: {
              name: true,
            },
          },
        },
        orderBy: {
          createdAt: 'desc',
        },
      });

      console.log(`✅ Created ${newEmails.length} test emails\n`);
      await analyzeEmails(newEmails);
    } else {
      await analyzeEmails(emails);
    }

    // Test email stage breakdown (like dashboard does)
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
    console.log('📊 EMAIL STAGE BREAKDOWN:\n');

    const stageGroups = await prisma.email.groupBy({
      by: ['stage'],
      where: {
        eventId: { in: eventIds },
      },
      _count: true,
    });

    if (stageGroups.length === 0) {
      console.log('   No email stages found.\n');
    } else {
      stageGroups.forEach((group, index) => {
        console.log(`   ${index + 1}. Stage: "${group.stage}"`);
        console.log(`      Count: ${group._count} emails\n`);
      });
    }

    // Test email status breakdown
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
    console.log('📊 EMAIL STATUS BREAKDOWN:\n');

    const statusGroups = await prisma.email.groupBy({
      by: ['status'],
      where: {
        eventId: { in: eventIds },
      },
      _count: true,
    });

    if (statusGroups.length === 0) {
      console.log('   No email statuses found.\n');
    } else {
      statusGroups.forEach((group, index) => {
        console.log(`   ${index + 1}. Status: "${group.status}"`);
        console.log(`      Count: ${group._count} emails\n`);
      });
    }

    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
    console.log('✅ Email stage test completed!\n');

  } catch (error) {
    console.error('❌ Error testing email stages:', error);
    throw error;
  } finally {
    await prisma.$disconnect();
  }
}

async function analyzeEmails(emails: any[]) {
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
  console.log('📋 EMAIL DETAILS:\n');

  // Group by status
  const byStatus = emails.reduce((acc, email) => {
    acc[email.status] = (acc[email.status] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  console.log('By Status:');
  Object.entries(byStatus).forEach(([status, count]) => {
    console.log(`   - ${status}: ${count} emails`);
  });
  console.log('');

  // Group by stage
  const byStage = emails.reduce((acc, email) => {
    acc[email.stage] = (acc[email.stage] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  console.log('By Stage:');
  Object.entries(byStage).forEach(([stage, count]) => {
    console.log(`   - ${stage}: ${count} emails`);
  });
  console.log('');

  // Show recent emails
  console.log('Recent Emails (last 10):');
  emails.slice(0, 10).forEach((email, index) => {
    console.log(`\n   ${index + 1}. ${email.subject}`);
    console.log(`      Stage: ${email.stage}`);
    console.log(`      Status: ${email.status}`);
    console.log(`      To: ${email.recipientName || 'N/A'} <${email.recipientEmail}>`);
    console.log(`      Event: ${email.event.name}`);
    if (email.sentAt) {
      console.log(`      Sent: ${email.sentAt.toLocaleString()}`);
    }
    if (email.repliedAt) {
      console.log(`      Replied: ${email.repliedAt.toLocaleString()}`);
    }
  });
  console.log('');
}

async function createTestEmails(eventId: string) {
  console.log('📝 Creating test emails with different stages and statuses...\n');

  const testEmails = [
    {
      subject: 'Initial Venue Inquiry',
      stage: 'initial-inquiry',
      status: 'sent',
      recipientEmail: 'muhamadkumail@yahoo.com',
      recipientName: 'Venue Manager',
      recipientType: 'contact',
      body: 'We are interested in booking your venue for an event.',
      workflowId: null,
      sentAt: new Date(),
    },
    {
      subject: 'Follow-up: Venue Availability',
      stage: 'follow-up',
      status: 'sent',
      recipientEmail: 'muhamadkumail@yahoo.com',
      recipientName: 'Venue Manager',
      recipientType: 'contact',
      body: 'Following up on our previous inquiry about venue availability.',
      workflowId: null,
      sentAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000), // 2 days ago
    },
    {
      subject: 'Contract Negotiation',
      stage: 'negotiation',
      status: 'replied',
      recipientEmail: 'muhamadkumail@yahoo.com',
      recipientName: 'Venue Manager',
      recipientType: 'contact',
      body: 'We would like to discuss the contract terms.',
      workflowId: null,
      sentAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000), // 5 days ago
      repliedAt: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000), // 4 days ago
    },
    {
      subject: 'Draft: Event Proposal',
      stage: 'initial-inquiry',
      status: 'draft',
      recipientEmail: 'muhamadkumail@yahoo.com',
      recipientName: 'Event Coordinator',
      recipientType: 'contact',
      body: 'Draft proposal for the upcoming event.',
      workflowId: null,
    },
    {
      subject: 'Final Confirmation',
      stage: 'confirmation',
      status: 'sent',
      recipientEmail: 'muhamadkumail@yahoo.com',
      recipientName: 'Venue Manager',
      recipientType: 'contact',
      body: 'This is to confirm our booking for the event.',
      workflowId: null,
      sentAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000), // 1 day ago
    },
  ];

  for (const emailData of testEmails) {
    const { workflowId, ...data } = emailData;
    await prisma.email.create({
      data: {
        ...data,
        eventId,
      } as any, // Type assertion to bypass strict type checking for optional fields
    });
  }

  console.log(`✅ Created ${testEmails.length} test emails with various stages and statuses\n`);
}

// Run the test
testEmailStages()
  .then(() => {
    console.log('🎉 Test completed successfully!\n');
    process.exit(0);
  })
  .catch((error) => {
    console.error('💥 Test failed:', error);
    process.exit(1);
  });

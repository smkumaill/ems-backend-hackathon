import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function checkDrafts() {
  console.log('🔍 Checking for draft emails in database...\n');
  
  try {
    const drafts = await prisma.email.findMany({
      where: { status: 'draft' },
      orderBy: { createdAt: 'desc' },
      take: 10,
      select: {
        id: true,
        recipientEmail: true,
        subject: true,
        status: true,
        metadata: true,
        createdAt: true,
      },
    });

    console.log(`📊 Found ${drafts.length} draft email(s)\n`);

    if (drafts.length > 0) {
      console.log('Draft Emails:');
      console.log('─'.repeat(80));
      
      drafts.forEach((draft, index) => {
        console.log(`\n${index + 1}. ID: ${draft.id}`);
        console.log(`   To: ${draft.recipientEmail}`);
        console.log(`   Subject: ${draft.subject}`);
        console.log(`   AI Generated: ${(draft.metadata as any)?.isAiGenerated || false}`);
        console.log(`   Created: ${draft.createdAt}`);
      });
      
      console.log('\n' + '─'.repeat(80));
    } else {
      console.log('❌ No draft emails found.');
      console.log('💡 Drafts are created when you receive replies to sent emails.');
    }

    // Check total email count by status
    const counts = await prisma.email.groupBy({
      by: ['status'],
      _count: true,
    });

    console.log('\n📈 Email counts by status:');
    counts.forEach(({ status, _count }) => {
      console.log(`   ${status}: ${_count}`);
    });

  } catch (error) {
    console.error('❌ Error:', error);
  } finally {
    await prisma.$disconnect();
  }
}

checkDrafts();

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function checkWebhookStatus() {
  const users = await prisma.user.findMany({
    select: {
      id: true,
      email: true,
      gmailConnected: true,
      gmailHistoryId: true,
      gmailWatchExpiration: true,
    },
    where: {
      gmailConnected: true,
    },
  });

  console.log('\n📊 Gmail Webhook Status\n');
  console.log('='.repeat(80));
  
  for (const user of users) {
    console.log(`\nUser: ${user.email} (${user.id})`);
    console.log(`  Gmail Connected: ${user.gmailConnected}`);
    console.log(`  History ID: ${user.gmailHistoryId || 'Not set'}`);
    console.log(`  Watch Expiration: ${user.gmailWatchExpiration ? user.gmailWatchExpiration.toISOString() : 'Not set'}`);
    
    if (user.gmailWatchExpiration) {
      const now = new Date();
      const daysLeft = Math.floor((user.gmailWatchExpiration.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
      console.log(`  Days until expiration: ${daysLeft}`);
      console.log(`  Status: ${daysLeft > 0 ? '✅ Active' : '❌ Expired'}`);
    } else {
      console.log(`  Status: ❌ Watch not enabled`);
    }
  }
  
  console.log('\n' + '='.repeat(80));
}

checkWebhookStatus()
  .catch(console.error)
  .finally(() => prisma.$disconnect());

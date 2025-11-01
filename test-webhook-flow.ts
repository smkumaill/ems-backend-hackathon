import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function testWebhookFlow() {
  console.log('\n🔍 Testing Gmail Webhook Flow\n');
  console.log('='.repeat(80));

  // 1. Check user's Gmail connection
  const user = await prisma.user.findFirst({
    where: { gmailConnected: true },
    select: {
      id: true,
      email: true,
      gmailEmail: true,
      gmailConnected: true,
      gmailHistoryId: true,
      gmailWatchExpiration: true,
    },
  });

  if (!user) {
    console.log('❌ No user with Gmail connected found');
    return;
  }

  console.log('\n✅ User Found:');
  console.log(`   Email: ${user.email}`);
  console.log(`   Gmail: ${user.gmailEmail}`);
  console.log(`   Connected: ${user.gmailConnected}`);
  console.log(`   History ID: ${user.gmailHistoryId}`);
  console.log(`   Watch Expiration: ${user.gmailWatchExpiration?.toISOString()}`);

  // 2. Check expiration
  if (user.gmailWatchExpiration) {
    const now = new Date();
    const hoursLeft = (user.gmailWatchExpiration.getTime() - now.getTime()) / (1000 * 60 * 60);
    const daysLeft = Math.floor(hoursLeft / 24);
    console.log(`   Time until expiration: ${daysLeft} days, ${Math.floor(hoursLeft % 24)} hours`);
    
    if (hoursLeft < 0) {
      console.log('   ⚠️  Watch EXPIRED - needs renewal!');
    } else if (hoursLeft < 24) {
      console.log('   ⚠️  Watch expires soon - will auto-renew');
    } else {
      console.log('   ✅ Watch is active');
    }
  }

  console.log('\n' + '='.repeat(80));
  console.log('\n📋 Next Steps:\n');
  console.log('1. Make sure your backend is running: npm run start:dev');
  console.log('2. Make sure ngrok is running: ngrok http 3001');
  console.log('3. Send a test email to: ' + user.gmailEmail);
  console.log('4. Watch backend logs for webhook notifications');
  console.log('\n💡 You should see logs like:');
  console.log('   [GmailWebhookService] 📧 Webhook received for: ' + user.gmailEmail);
  console.log('   [GmailWebhookService] Processing Gmail history...');
  console.log('\n');
}

testWebhookFlow()
  .catch(console.error)
  .finally(() => prisma.$disconnect());

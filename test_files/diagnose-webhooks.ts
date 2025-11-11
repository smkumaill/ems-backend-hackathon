import { PrismaClient } from '@prisma/client';
import axios from 'axios';

const prisma = new PrismaClient();

async function diagnoseWebhooks() {
  console.log('\n🔍 Gmail Webhook Diagnostics\n');
  console.log('='.repeat(80));

  // 1. Check database status
  console.log('\n1️⃣  Database Status:');
  const users = await prisma.user.findMany({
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

  if (users.length === 0) {
    console.log('   ❌ No users with Gmail connected');
    await prisma.$disconnect();
    return;
  }

  for (const user of users) {
    console.log(`\n   User: ${user.email}`);
    console.log(`   Gmail: ${user.gmailEmail}`);
    console.log(`   History ID: ${user.gmailHistoryId || 'Not set'}`);
    
    if (user.gmailWatchExpiration) {
      const now = new Date();
      const daysLeft = Math.floor(
        (user.gmailWatchExpiration.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)
      );
      const hoursLeft = Math.floor(
        (user.gmailWatchExpiration.getTime() - now.getTime()) / (1000 * 60 * 60)
      );
      console.log(`   Watch expires: ${user.gmailWatchExpiration.toISOString()}`);
      console.log(`   Time left: ${daysLeft} days, ${hoursLeft % 24} hours`);
      console.log(`   Status: ${daysLeft > 0 ? '✅ Active' : '❌ Expired'}`);
    } else {
      console.log(`   ❌ Watch not enabled`);
    }
  }

  // 2. Check backend server
  console.log('\n\n2️⃣  Backend Server Status:');
  try {
    const response = await axios.get('http://localhost:3001/health', { timeout: 3000 });
    console.log('   ✅ Backend is running');
    console.log(`   Response: ${JSON.stringify(response.data)}`);
  } catch (error: any) {
    if (error.code === 'ECONNREFUSED') {
      console.log('   ❌ Backend not running on port 3001');
      console.log('   ⚠️  Start with: npm run start:dev');
    } else {
      console.log(`   ⚠️  Backend check failed: ${error.message}`);
    }
  }

  // 3. Check webhook endpoint
  console.log('\n\n3️⃣  Webhook Endpoint Test:');
  try {
    const testUserId = users[0].id;
    const response = await axios.post(
      `http://localhost:3001/gmail/webhook/test/${testUserId}`,
      {},
      { timeout: 5000 }
    );
    console.log('   ✅ Webhook endpoint is accessible');
    console.log(`   Response: ${JSON.stringify(response.data)}`);
  } catch (error: any) {
    console.log(`   ❌ Webhook endpoint failed: ${error.message}`);
  }

  // 4. Check recent sent emails
  console.log('\n\n4️⃣  Recent Sent Emails (waiting for replies):');
  const sentEmails = await prisma.email.findMany({
    where: {
      status: 'sent',
      gmailThreadId: { not: null },
    },
    orderBy: { sentAt: 'desc' },
    take: 5,
    select: {
      id: true,
      recipientEmail: true,
      subject: true,
      sentAt: true,
      gmailThreadId: true,
      status: true,
    },
  });

  if (sentEmails.length === 0) {
    console.log('   ℹ️  No sent emails found');
  } else {
    console.log(`   Found ${sentEmails.length} sent email(s):\n`);
    for (const email of sentEmails) {
      const timeSinceSent = Math.floor(
        (Date.now() - email.sentAt!.getTime()) / (1000 * 60)
      );
      console.log(`   📧 ${email.recipientEmail}`);
      console.log(`      Subject: ${email.subject}`);
      console.log(`      Sent: ${timeSinceSent} minutes ago`);
      console.log(`      Thread: ${email.gmailThreadId}`);
      console.log(`      Status: ${email.status}`);
      console.log();
    }
  }

  // 5. Check received replies
  console.log('\n5️⃣  Received Replies:');
  const replies = await prisma.email.findMany({
    where: {
      status: 'replied',
      repliedAt: { not: null },
    },
    orderBy: { repliedAt: 'desc' },
    take: 5,
    select: {
      id: true,
      recipientEmail: true,
      subject: true,
      repliedAt: true,
      reply: true,
    },
  });

  if (replies.length === 0) {
    console.log('   ℹ️  No replies received yet');
  } else {
    console.log(`   Found ${replies.length} reply/replies:\n`);
    for (const reply of replies) {
      console.log(`   💬 From: ${reply.recipientEmail}`);
      console.log(`      At: ${reply.repliedAt?.toISOString()}`);
      console.log(`      Preview: ${reply.reply?.substring(0, 100)}...`);
      console.log();
    }
  }

  // 6. Environment check
  console.log('\n6️⃣  Environment Configuration:');
  const requiredEnvVars = [
    'GOOGLE_CLOUD_PROJECT_ID',
    'GMAIL_PUBSUB_TOPIC',
    'GOOGLE_CLIENT_ID',
    'GOOGLE_CLIENT_SECRET',
  ];

  for (const varName of requiredEnvVars) {
    const value = process.env[varName];
    if (value) {
      console.log(`   ✅ ${varName}: ${value.substring(0, 20)}...`);
    } else {
      console.log(`   ❌ ${varName}: Not set`);
    }
  }

  // 7. Recommendations
  console.log('\n\n📋 Recommendations:');
  console.log('='.repeat(80));
  
  const expiration = users[0]?.gmailWatchExpiration;
  if (!expiration) {
    console.log('\n❌ Gmail watch not enabled:');
    console.log('   Run: curl -X POST http://localhost:3001/gmail/webhook/enable/<userId>');
  } else {
    const now = new Date();
    const daysLeft = Math.floor((expiration.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    
    if (daysLeft <= 0) {
      console.log('\n❌ Gmail watch expired:');
      console.log('   Run: curl -X POST http://localhost:3001/gmail/webhook/renew/<userId>');
    } else if (daysLeft < 2) {
      console.log('\n⚠️  Gmail watch expiring soon:');
      console.log('   Run: curl -X POST http://localhost:3001/gmail/webhook/renew/<userId>');
    }
  }

  if (sentEmails.length > 0 && replies.length === 0) {
    console.log('\n⚠️  You have sent emails but no replies received:');
    console.log('   1. Check if replies were actually sent to your Gmail');
    console.log('   2. Verify ngrok/tunnel is still running and accessible');
    console.log('   3. Check Pub/Sub subscription exists in Google Cloud Console');
    console.log('   4. View backend logs for incoming webhook notifications');
    console.log('\n   To test manually:');
    console.log(`   - Send a test email to yourself and reply`);
    console.log(`   - Check logs: docker logs -f backend (or npm run start:dev logs)`);
  }

  console.log('\n' + '='.repeat(80) + '\n');
  await prisma.$disconnect();
}

diagnoseWebhooks().catch((error) => {
  console.error('Error:', error);
  prisma.$disconnect();
});

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function updateContactEmails() {
  const newEmail = 'muhamadkumail@yahoo.com';
  
  console.log('🔄 Updating all contact emails...\n');
  
  try {
    // First, let's see how many contacts we have
    const totalContacts = await prisma.contact.count();
    console.log(`📊 Total contacts in database: ${totalContacts}`);
    
    // Show a few current emails
    const sampleContacts = await prisma.contact.findMany({
      take: 5,
      select: {
        name: true,
        email: true,
      },
    });
    
    console.log('\n📋 Sample of current emails:');
    sampleContacts.forEach(contact => {
      console.log(`   ${contact.name}: ${contact.email}`);
    });
    
    console.log(`\n⚠️  About to update ALL ${totalContacts} contact emails to: ${newEmail}`);
    console.log('   This will affect all contacts in the database.');
    
    // Perform the update
    const result = await prisma.contact.updateMany({
      data: {
        email: newEmail,
      },
    });
    
    console.log(`\n✅ Successfully updated ${result.count} contact email(s) to ${newEmail}`);
    
    // Verify the update
    const verifyContacts = await prisma.contact.findMany({
      take: 5,
      select: {
        name: true,
        email: true,
      },
    });
    
    console.log('\n📋 Verification - Sample of updated emails:');
    verifyContacts.forEach(contact => {
      console.log(`   ${contact.name}: ${contact.email}`);
    });
    
    console.log('\n🎉 Email update complete!');
    
  } catch (error) {
    console.error('❌ Error updating contact emails:', error);
  } finally {
    await prisma.$disconnect();
  }
}

updateContactEmails();

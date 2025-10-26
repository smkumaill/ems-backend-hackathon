import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function updateAllContactEmails() {
  console.log('📧 Updating all contact emails...\n');

  try {
    // First, count how many contacts we have
    const totalContacts = await prisma.contact.count();
    console.log(`📊 Found ${totalContacts} contacts in the database\n`);

    if (totalContacts === 0) {
      console.log('⚠️  No contacts found to update');
      return;
    }

    // Ask for confirmation
    console.log('⚠️  WARNING: This will update ALL contact emails to muhamadkumail@yahoo.com');
    console.log(`   Contacts affected: ${totalContacts}`);
    console.log('');

    // Update all contacts
    const result = await prisma.contact.updateMany({
      data: {
        email: 'muhamadkumail@yahoo.com',
      },
    });

    console.log('✅ Update complete!');
    console.log(`   Updated: ${result.count} contacts`);
    console.log('');

    // Show some sample contacts
    const sampleContacts = await prisma.contact.findMany({
      take: 10,
      select: {
        id: true,
        name: true,
        email: true,
        category: true,
      },
    });

    console.log('📋 Sample of updated contacts:');
    sampleContacts.forEach((contact, index) => {
      console.log(`   ${index + 1}. ${contact.name}`);
      console.log(`      Email: ${contact.email}`);
      console.log(`      Category: ${contact.category}`);
      console.log('');
    });

  } catch (error) {
    console.error('❌ Error updating contact emails:', error);
    throw error;
  } finally {
    await prisma.$disconnect();
  }
}

updateAllContactEmails();

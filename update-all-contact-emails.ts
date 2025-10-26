import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function updateAllContactEmails() {
  try {
    console.log('🔄 Starting to update all contact emails...\n');

    const newEmail = 'muhamadkumail@yahoo.com';

    // Get current count of contacts
    const totalContacts = await prisma.contact.count();
    console.log(`📊 Found ${totalContacts} contacts in database\n`);

    if (totalContacts === 0) {
      console.log('⚠️  No contacts found in database.');
      return;
    }

    // Update all contacts to use the new email
    const result = await prisma.contact.updateMany({
      data: {
        email: newEmail,
      },
    });

    console.log(`✅ Successfully updated ${result.count} contact emails to: ${newEmail}\n`);

    // Verify the update
    const updatedContacts = await prisma.contact.findMany({
      where: { email: newEmail },
      select: {
        id: true,
        name: true,
        email: true,
        category: true,
      },
      take: 10,
    });

    console.log('📋 Sample of updated contacts (first 10):');
    updatedContacts.forEach((contact, index) => {
      console.log(`   ${index + 1}. ${contact.name} (${contact.category}) - ${contact.email}`);
    });

    if (totalContacts > 10) {
      console.log(`   ... and ${totalContacts - 10} more`);
    }

    console.log('\n✅ Email update completed successfully!');

  } catch (error) {
    console.error('❌ Error updating contact emails:', error);
    throw error;
  } finally {
    await prisma.$disconnect();
  }
}

updateAllContactEmails()
  .catch((error) => {
    console.error('Failed to update emails:', error);
    process.exit(1);
  });

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function listContacts() {
  console.log('📋 Listing all contacts...\n');
  
  try {
    const contacts = await prisma.contact.findMany({
      orderBy: [
        { contactType: 'asc' },
        { name: 'asc' },
      ],
    });

    console.log(`📊 Total contacts: ${contacts.length}\n`);

    if (contacts.length > 0) {
      console.log('─'.repeat(80));
      
      contacts.forEach((contact, index) => {
        console.log(`\n${index + 1}. ${contact.name}`);
        console.log(`   ID: ${contact.id}`);
        console.log(`   Type: ${contact.contactType}`);
        console.log(`   Category: ${contact.category}`);
        console.log(`   Email: ${contact.email || 'N/A'}`);
        console.log(`   Phone: ${contact.phone || 'N/A'}`);
        console.log(`   Rating: ⭐ ${contact.stars} (${contact.reviews} reviews)`);
        console.log(`   Website: ${contact.website || 'N/A'}`);
      });
      
      console.log('\n' + '─'.repeat(80));
    }

    // Group by contact type
    const byType = await prisma.contact.groupBy({
      by: ['contactType'],
      _count: true,
    });

    console.log('\n📊 Contacts by Type:');
    byType.forEach(({ contactType, _count }) => {
      console.log(`   ${contactType}: ${_count}`);
    });

    // Group by category
    const byCategory = await prisma.contact.groupBy({
      by: ['category'],
      _count: true,
      orderBy: {
        _count: {
          category: 'desc',
        },
      },
    });

    console.log('\n📊 Contacts by Category:');
    byCategory.forEach(({ category, _count }) => {
      console.log(`   ${category}: ${_count}`);
    });

    // Top rated contacts
    const topRated = await prisma.contact.findMany({
      where: {
        stars: { gte: 4.8 },
      },
      orderBy: [
        { stars: 'desc' },
        { reviews: 'desc' },
      ],
      take: 5,
    });

    console.log('\n🌟 Top Rated Contacts (4.8+ stars):');
    topRated.forEach((contact, index) => {
      console.log(`   ${index + 1}. ${contact.name} - ⭐ ${contact.stars} (${contact.reviews} reviews)`);
    });

  } catch (error) {
    console.error('❌ Error:', error);
  } finally {
    await prisma.$disconnect();
  }
}

listContacts();

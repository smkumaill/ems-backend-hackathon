import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function showContactsSummary() {
  console.log('📊 CONTACTS DATABASE SUMMARY\n');
  console.log('═'.repeat(70));

  try {
    // Total counts
    const totalContacts = await prisma.contact.count();
    const byCategory = await prisma.contact.groupBy({
      by: ['category'],
      _count: true,
      orderBy: {
        _count: {
          category: 'desc',
        },
      },
    });

    console.log('\n📈 TOTAL CONTACTS: ' + totalContacts);
    console.log('═'.repeat(70) + '\n');

    console.log('📋 Breakdown by Category:\n');
    byCategory.forEach(({ category, _count }) => {
      const percentage = (((_count / totalContacts) * 100)).toFixed(1);
      const bar = '█'.repeat(Math.round(_count / 2));
      console.log(`   ${category.padEnd(20)} ${String(_count).padStart(2)} (${percentage.padStart(5)}%) ${bar}`);
    });

    // Top rated overall
    console.log('\n' + '─'.repeat(70));
    console.log('🌟 TOP 10 HIGHEST RATED CONTACTS (All Categories)\n');
    
    const topRated = await prisma.contact.findMany({
      orderBy: [
        { stars: 'desc' },
        { reviews: 'desc' },
      ],
      take: 10,
    });

    topRated.forEach((contact, index) => {
      const stars = '⭐'.repeat(Math.round(contact.stars));
      console.log(`   ${String(index + 1).padStart(2)}. ${contact.name.padEnd(35)} ${stars} ${contact.stars} (${contact.reviews} reviews)`);
      console.log(`       ${contact.category} - ${contact.email}`);
    });

    // Venues specifically
    console.log('\n' + '─'.repeat(70));
    console.log('🏢 ALL VENUE CONTACTS (Sorted by Rating)\n');
    
    const venues = await prisma.contact.findMany({
      where: { category: 'venue' },
      orderBy: [
        { stars: 'desc' },
        { reviews: 'desc' },
      ],
    });

    venues.forEach((venue, index) => {
      console.log(`   ${String(index + 1).padStart(2)}. ${venue.name.padEnd(35)} ⭐ ${venue.stars} (${venue.reviews} reviews)`);
    });

    // Non-venue contacts
    console.log('\n' + '─'.repeat(70));
    console.log('🎯 OTHER SERVICE PROVIDERS (Non-Venue)\n');
    
    const others = await prisma.contact.findMany({
      where: { category: { not: 'venue' } },
      orderBy: [
        { stars: 'desc' },
        { name: 'asc' },
      ],
    });

    const categoriesShown = new Set();
    others.forEach((contact) => {
      if (!categoriesShown.has(contact.category)) {
        categoriesShown.add(contact.category);
        console.log(`\n   ${contact.category.toUpperCase()}:`);
      }
      console.log(`      • ${contact.name.padEnd(35)} ⭐ ${contact.stars} - ${contact.email}`);
    });

    // Statistics
    console.log('\n' + '═'.repeat(70));
    console.log('📊 STATISTICS\n');
    
    const avgStars = await prisma.contact.aggregate({
      _avg: { stars: true },
    });
    
    const avgReviews = await prisma.contact.aggregate({
      _avg: { reviews: true },
    });

    const contactsWithEmail = await prisma.contact.count({
      where: { email: { not: null } },
    });

    const contactsWithPhone = await prisma.contact.count({
      where: { phone: { not: null } },
    });

    console.log(`   Average Rating:        ⭐ ${avgStars._avg.stars?.toFixed(2)}`);
    console.log(`   Average Reviews:       ${avgReviews._avg.reviews?.toFixed(0)} reviews`);
    console.log(`   Contacts with Email:   ${contactsWithEmail} (${((contactsWithEmail/totalContacts)*100).toFixed(1)}%)`);
    console.log(`   Contacts with Phone:   ${contactsWithPhone} (${((contactsWithPhone/totalContacts)*100).toFixed(1)}%)`);
    
    console.log('\n' + '═'.repeat(70));
    console.log('✅ Database is ready for testing!\n');

  } catch (error) {
    console.error('❌ Error:', error);
  } finally {
    await prisma.$disconnect();
  }
}

showContactsSummary();

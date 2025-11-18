/**
 * Add random ratings to all venue contacts
 * Generates ratings between 3.0 and 5.0 with 1 decimal place
 */

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

function generateRandomRating(): number {
  // Generate random number between 3.0 and 5.0
  const min = 3.0;
  const max = 5.0;
  const random = Math.random() * (max - min) + min;
  
  // Round to 1 decimal place
  return Math.round(random * 10) / 10;
}

async function addRandomRatings() {
  console.log('=' .repeat(80));
  console.log('ADDING RANDOM RATINGS TO VENUES');
  console.log('=' .repeat(80));
  console.log('');

  try {
    // Get all contacts that are vendors (venues)
    const venues = await prisma.contact.findMany({
      where: {
        contactType: 'vendor'
      },
      select: {
        id: true,
        name: true,
        stars: true
      }
    });

    if (venues.length === 0) {
      console.log('No venues found in the database.');
      return;
    }

    console.log(`Found ${venues.length} venues`);
    console.log('');

    let updated = 0;

    for (const venue of venues) {
      const rating = generateRandomRating();
      
      await prisma.contact.update({
        where: { id: venue.id },
        data: { stars: rating }
      });

      console.log(`✓ ${venue.name}: ${rating} stars`);
      updated++;
    }

    console.log('');
    console.log('=' .repeat(80));
    console.log('COMPLETE');
    console.log('=' .repeat(80));
    console.log(`Updated ${updated} venues with random ratings`);

  } catch (error) {
    console.error('Error:', error);
    throw error;
  } finally {
    await prisma.$disconnect();
  }
}

// Run the script
addRandomRatings();

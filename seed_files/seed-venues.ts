import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const venueContacts = [
  {
    name: 'The Metropolitan Hall',
    category: 'venue',
    contactType: 'vendor',
    email: 'events@metropolitanhall.com',
    phone: '+1 (555) 201-3001',
    address: '100 Metropolitan Avenue, Manhattan, NY 10007',
    website: 'https://metropolitanhall.com',
    stars: 4.9,
    reviews: 312,
  },
  {
    name: 'Riverside Convention Center',
    category: 'venue',
    contactType: 'vendor',
    email: 'bookings@riversidecc.com',
    phone: '+1 (555) 202-3002',
    address: '250 Riverside Drive, Brooklyn, NY 11205',
    website: 'https://riversidecc.com',
    stars: 4.8,
    reviews: 267,
  },
  {
    name: 'Crystal Palace Banquet',
    category: 'venue',
    contactType: 'vendor',
    email: 'info@crystalpalacebanquet.com',
    phone: '+1 (555) 203-3003',
    address: '375 Palace Street, Queens, NY 11358',
    website: 'https://crystalpalacebanquet.com',
    stars: 4.9,
    reviews: 289,
  },
  {
    name: 'Garden Terrace Events',
    category: 'venue',
    contactType: 'vendor',
    email: 'reserve@gardenterrace.com',
    phone: '+1 (555) 204-3004',
    address: '450 Garden Way, Staten Island, NY 10304',
    website: 'https://gardenterrace.com',
    stars: 4.7,
    reviews: 198,
  },
  {
    name: 'The Grand Atrium',
    category: 'venue',
    contactType: 'vendor',
    email: 'events@grandatrium.com',
    phone: '+1 (555) 205-3005',
    address: '575 Atrium Plaza, Bronx, NY 10454',
    website: 'https://grandatrium.com',
    stars: 4.8,
    reviews: 245,
  },
  {
    name: 'Skyline Rooftop Venue',
    category: 'venue',
    contactType: 'vendor',
    email: 'bookings@skylinerooftop.com',
    phone: '+1 (555) 206-3006',
    address: '680 Skyline Boulevard, Manhattan, NY 10008',
    website: 'https://skylinerooftop.com',
    stars: 4.9,
    reviews: 356,
  },
  {
    name: 'Heritage Estate & Gardens',
    category: 'venue',
    contactType: 'vendor',
    email: 'info@heritageestate.com',
    phone: '+1 (555) 207-3007',
    address: '795 Heritage Lane, Brooklyn, NY 11206',
    website: 'https://heritageestate.com',
    stars: 4.9,
    reviews: 412,
  },
  {
    name: 'Oceanview Conference Center',
    category: 'venue',
    contactType: 'vendor',
    email: 'conferences@oceanviewcc.com',
    phone: '+1 (555) 208-3008',
    address: '820 Ocean Parkway, Staten Island, NY 10305',
    website: 'https://oceanviewcc.com',
    stars: 4.7,
    reviews: 223,
  },
  {
    name: 'The Luminous Pavilion',
    category: 'venue',
    contactType: 'vendor',
    email: 'events@luminouspavilion.com',
    phone: '+1 (555) 209-3009',
    address: '935 Pavilion Road, Queens, NY 11359',
    website: 'https://luminouspavilion.com',
    stars: 4.8,
    reviews: 278,
  },
  {
    name: 'Victorian Manor House',
    category: 'venue',
    contactType: 'vendor',
    email: 'bookings@victorianmanor.com',
    phone: '+1 (555) 210-3010',
    address: '1040 Manor Drive, Bronx, NY 10455',
    website: 'https://victorianmanor.com',
    stars: 4.9,
    reviews: 334,
  },
  {
    name: 'The Marble Hall',
    category: 'venue',
    contactType: 'vendor',
    email: 'info@marblehall.com',
    phone: '+1 (555) 211-3011',
    address: '1155 Marble Street, Manhattan, NY 10009',
    website: 'https://marblehall.com',
    stars: 4.8,
    reviews: 291,
  },
  {
    name: 'Lakeside Lodge & Events',
    category: 'venue',
    contactType: 'vendor',
    email: 'reservations@lakesidelodge.com',
    phone: '+1 (555) 212-3012',
    address: '1260 Lakeside Avenue, Brooklyn, NY 11207',
    website: 'https://lakesidelodge.com',
    stars: 4.7,
    reviews: 205,
  },
  {
    name: 'The Plaza Ballroom',
    category: 'venue',
    contactType: 'vendor',
    email: 'events@plazaballroom.com',
    phone: '+1 (555) 213-3013',
    address: '1375 Plaza Circle, Queens, NY 11360',
    website: 'https://plazaballroom.com',
    stars: 4.9,
    reviews: 387,
  },
  {
    name: 'Sunset View Terrace',
    category: 'venue',
    contactType: 'vendor',
    email: 'bookings@sunsetview.com',
    phone: '+1 (555) 214-3014',
    address: '1480 Sunset Boulevard, Staten Island, NY 10306',
    website: 'https://sunsetview.com',
    stars: 4.8,
    reviews: 256,
  },
  {
    name: 'The Diamond Pavilion',
    category: 'venue',
    contactType: 'vendor',
    email: 'info@diamondpavilion.com',
    phone: '+1 (555) 215-3015',
    address: '1595 Diamond Way, Bronx, NY 10456',
    website: 'https://diamondpavilion.com',
    stars: 4.7,
    reviews: 189,
  },
  {
    name: 'Elegant Court Banquet Hall',
    category: 'venue',
    contactType: 'vendor',
    email: 'events@elegantcourt.com',
    phone: '+1 (555) 216-3016',
    address: '1700 Court Street, Manhattan, NY 10010',
    website: 'https://elegantcourt.com',
    stars: 4.9,
    reviews: 345,
  },
  {
    name: 'Botanical Garden Events',
    category: 'venue',
    contactType: 'vendor',
    email: 'bookings@botanicalevents.com',
    phone: '+1 (555) 217-3017',
    address: '1815 Botanical Avenue, Brooklyn, NY 11208',
    website: 'https://botanicalevents.com',
    stars: 4.9,
    reviews: 423,
  },
  {
    name: 'The Empire Room',
    category: 'venue',
    contactType: 'vendor',
    email: 'reservations@empireroom.com',
    phone: '+1 (555) 218-3018',
    address: '1920 Empire State Plaza, Manhattan, NY 10011',
    website: 'https://empireroom.com',
    stars: 4.8,
    reviews: 301,
  },
  {
    name: 'Harborside Event Space',
    category: 'venue',
    contactType: 'vendor',
    email: 'events@harborsideevents.com',
    phone: '+1 (555) 219-3019',
    address: '2035 Harbor Drive, Staten Island, NY 10307',
    website: 'https://harborsideevents.com',
    stars: 4.7,
    reviews: 234,
  },
  {
    name: 'The Royal Palace Hall',
    category: 'venue',
    contactType: 'vendor',
    email: 'info@royalpalacehall.com',
    phone: '+1 (555) 220-3020',
    address: '2140 Royal Boulevard, Queens, NY 11361',
    website: 'https://royalpalacehall.com',
    stars: 4.9,
    reviews: 367,
  },
];

async function seedVenues() {
  console.log('🏢 Starting to seed venue contacts...\n');

  try {
    // Use existing user ID - you can change this to your user ID
    const userId = '97009675-2f47-4ea0-b9b0-264a2024fa69'; // Muhammad Kumail
    
    // Verify user exists
    const user = await prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      console.error(`❌ User with ID ${userId} not found. Please create this user first.`);
      return;
    }

    const ownerId = userId;

    // Check current venue count
    const existingVenues = await prisma.contact.count({
      where: { category: 'venue', userId: ownerId },
    });
    console.log(`📊 Current venue count for user ${ownerId}: ${existingVenues}\n`);

    let created = 0;
    let skipped = 0;

    for (const venue of venueContacts) {
      try {
        // Check if venue with this email already exists
        const existing = await prisma.contact.findFirst({
          where: { email: venue.email, userId: ownerId },
        });

        if (existing) {
          console.log(`⏭️  Skipped: ${venue.name} (already exists)`);
          skipped++;
          continue;
        }

        // Create the venue
        await prisma.contact.create({
          data: {
            ...venue,
            userId: ownerId,
          },
        });

        console.log(`✅ Created: ${venue.name} - ⭐ ${venue.stars} (${venue.reviews} reviews)`);
        created++;
      } catch (error) {
        console.error(`❌ Error creating ${venue.name}:`, error.message);
      }
    }

    console.log('\n' + '─'.repeat(60));
    console.log(`📈 Summary:`);
    console.log(`   ✅ Created: ${created} venues`);
    console.log(`   ⏭️  Skipped: ${skipped} venues`);
    console.log(`   📊 Total venues now: ${existingVenues + created}`);
    console.log('─'.repeat(60) + '\n');

    // Show all venues sorted by rating
    const allVenues = await prisma.contact.findMany({
      where: { category: 'venue', userId: ownerId },
      orderBy: [
        { stars: 'desc' },
        { reviews: 'desc' },
      ],
    });

    console.log('🏢 All Venue Contacts:\n');
    allVenues.forEach((venue, index) => {
      console.log(
        `${index + 1}. ${venue.name} - ⭐ ${venue.stars} (${venue.reviews} reviews)`,
      );
      console.log(`   📧 ${venue.email}`);
      console.log(`   📞 ${venue.phone}`);
      console.log(`   📍 ${venue.address}`);
      console.log('');
    });

    // Top rated venues
    const topVenues = allVenues.filter(v => v.stars >= 4.9).slice(0, 5);
    
    console.log('🌟 Top Rated Venues (4.9+ stars):\n');
    topVenues.forEach((venue, index) => {
      console.log(`   ${index + 1}. ${venue.name} - ⭐ ${venue.stars} (${venue.reviews} reviews)`);
    });

    // Overall statistics
    const totalContacts = await prisma.contact.count({ where: { userId: ownerId } });
    const venueCount = await prisma.contact.count({ where: { category: 'venue', userId: ownerId } });
    const venuePercentage = totalContacts === 0 ? '0.0' : ((venueCount / totalContacts) * 100).toFixed(1);

    console.log('\n📊 Overall Statistics:');
    console.log(`   Total Contacts: ${totalContacts}`);
    console.log(`   Venue Contacts: ${venueCount} (${venuePercentage}%)`);
    console.log(`   Other Categories: ${totalContacts - venueCount}`);

  } catch (error) {
    console.error('❌ Error seeding venues:', error);
  } finally {
    await prisma.$disconnect();
  }
}

seedVenues();

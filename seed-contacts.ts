import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const dummyContacts = [
  {
    name: 'Grand Ballroom Venues',
    category: 'venue',
    contactType: 'vendor',
    email: 'info@grandballroom.com',
    phone: '+1 (555) 101-2001',
    address: '123 Event Plaza, Downtown, NY 10001',
    website: 'https://grandballroom.com',
    stars: 4.8,
    reviews: 156,
  },
  {
    name: 'Elegant Catering Services',
    category: 'catering',
    contactType: 'vendor',
    email: 'bookings@elegantcatering.com',
    phone: '+1 (555) 102-2002',
    address: '456 Culinary Street, Brooklyn, NY 11201',
    website: 'https://elegantcatering.com',
    stars: 4.9,
    reviews: 203,
  },
  {
    name: 'ProPhoto Studios',
    category: 'photography',
    contactType: 'vendor',
    email: 'contact@prophotostudios.com',
    phone: '+1 (555) 103-2003',
    address: '789 Camera Lane, Manhattan, NY 10002',
    website: 'https://prophotostudios.com',
    stars: 4.7,
    reviews: 142,
  },
  {
    name: 'DJ Master Mix',
    category: 'entertainment',
    contactType: 'vendor',
    email: 'bookings@djmastermix.com',
    phone: '+1 (555) 104-2004',
    address: '321 Music Avenue, Queens, NY 11354',
    website: 'https://djmastermix.com',
    stars: 4.6,
    reviews: 98,
  },
  {
    name: 'Floral Dreams',
    category: 'florist',
    contactType: 'vendor',
    email: 'orders@floraldreams.com',
    phone: '+1 (555) 105-2005',
    address: '654 Garden Road, Staten Island, NY 10301',
    website: 'https://floraldreams.com',
    stars: 4.9,
    reviews: 187,
  },
  {
    name: 'Party Decor Unlimited',
    category: 'decoration',
    contactType: 'vendor',
    email: 'info@partydecor.com',
    phone: '+1 (555) 106-2006',
    address: '987 Design Boulevard, Bronx, NY 10451',
    website: 'https://partydecor.com',
    stars: 4.5,
    reviews: 121,
  },
  {
    name: 'Luxury Limo Services',
    category: 'transportation',
    contactType: 'vendor',
    email: 'reservations@luxurylimo.com',
    phone: '+1 (555) 107-2007',
    address: '147 Transport Way, Manhattan, NY 10003',
    website: 'https://luxurylimo.com',
    stars: 4.8,
    reviews: 176,
  },
  {
    name: 'Sweet Treats Bakery',
    category: 'bakery',
    contactType: 'vendor',
    email: 'orders@sweettreats.com',
    phone: '+1 (555) 108-2008',
    address: '258 Baker Street, Brooklyn, NY 11202',
    website: 'https://sweettreats.com',
    stars: 4.9,
    reviews: 234,
  },
  {
    name: 'TechAV Solutions',
    category: 'av-equipment',
    contactType: 'vendor',
    email: 'rentals@techav.com',
    phone: '+1 (555) 109-2009',
    address: '369 Technology Drive, Queens, NY 11355',
    website: 'https://techav.com',
    stars: 4.7,
    reviews: 145,
  },
  {
    name: 'EventPro Security',
    category: 'security',
    contactType: 'vendor',
    email: 'bookings@eventprosecurity.com',
    phone: '+1 (555) 110-2010',
    address: '741 Safety Lane, Manhattan, NY 10004',
    website: 'https://eventprosecurity.com',
    stars: 4.8,
    reviews: 167,
  },
  {
    name: 'Classic Rentals',
    category: 'equipment-rental',
    contactType: 'vendor',
    email: 'info@classicrentals.com',
    phone: '+1 (555) 111-2011',
    address: '852 Rental Plaza, Bronx, NY 10452',
    website: 'https://classicrentals.com',
    stars: 4.6,
    reviews: 112,
  },
  {
    name: 'Invitation Designs Co',
    category: 'printing',
    contactType: 'vendor',
    email: 'design@invitationdesigns.com',
    phone: '+1 (555) 112-2012',
    address: '963 Print Street, Brooklyn, NY 11203',
    website: 'https://invitationdesigns.com',
    stars: 4.7,
    reviews: 156,
  },
  {
    name: 'Live Band Bookings',
    category: 'entertainment',
    contactType: 'vendor',
    email: 'bands@livebookings.com',
    phone: '+1 (555) 113-2013',
    address: '159 Music Row, Staten Island, NY 10302',
    website: 'https://livebookings.com',
    stars: 4.9,
    reviews: 189,
  },
  {
    name: 'Makeup Artistry Pro',
    category: 'beauty',
    contactType: 'vendor',
    email: 'bookings@makeupartistrypro.com',
    phone: '+1 (555) 114-2014',
    address: '357 Beauty Avenue, Manhattan, NY 10005',
    website: 'https://makeupartistrypro.com',
    stars: 4.8,
    reviews: 198,
  },
  {
    name: 'Video Production Plus',
    category: 'videography',
    contactType: 'vendor',
    email: 'info@videoproplus.com',
    phone: '+1 (555) 115-2015',
    address: '486 Film Street, Queens, NY 11356',
    website: 'https://videoproplus.com',
    stars: 4.7,
    reviews: 134,
  },
  {
    name: 'Furniture Rentals NYC',
    category: 'furniture',
    contactType: 'vendor',
    email: 'rentals@furniturenyc.com',
    phone: '+1 (555) 116-2016',
    address: '597 Furniture Boulevard, Bronx, NY 10453',
    website: 'https://furniturenyc.com',
    stars: 4.6,
    reviews: 123,
  },
  {
    name: 'Event Lighting Specialists',
    category: 'lighting',
    contactType: 'vendor',
    email: 'lighting@eventlighting.com',
    phone: '+1 (555) 117-2017',
    address: '678 Illumination Way, Brooklyn, NY 11204',
    website: 'https://eventlighting.com',
    stars: 4.9,
    reviews: 201,
  },
  {
    name: 'Valet Parking Services',
    category: 'parking',
    contactType: 'vendor',
    email: 'valet@parkingservices.com',
    phone: '+1 (555) 118-2018',
    address: '789 Parking Plaza, Manhattan, NY 10006',
    website: 'https://parkingservices.com',
    stars: 4.5,
    reviews: 87,
  },
  {
    name: 'Event Planning Consultants',
    category: 'consulting',
    contactType: 'vendor',
    email: 'consult@eventplanning.com',
    phone: '+1 (555) 119-2019',
    address: '890 Consultant Lane, Staten Island, NY 10303',
    website: 'https://eventplanning.com',
    stars: 4.8,
    reviews: 178,
  },
  {
    name: 'Premium Bar Services',
    category: 'bar-service',
    contactType: 'vendor',
    email: 'bookings@premiumbar.com',
    phone: '+1 (555) 120-2020',
    address: '901 Beverage Street, Queens, NY 11357',
    website: 'https://premiumbar.com',
    stars: 4.9,
    reviews: 223,
  },
];

async function main() {
  try {
    console.log('🌱 Starting to seed contacts...\n');

    // Use an existing user ID - you can change this to your user ID
    // To find your user ID, query: SELECT id, email FROM users;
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

    // Check if contacts already exist
    const existingCount = await prisma.contact.count({
      where: { userId: ownerId },
    });
    console.log(`📊 Current contact count for user ${ownerId}: ${existingCount}\n`);

    let created = 0;
    let skipped = 0;

    for (const contact of dummyContacts) {
      try {
        // Check if contact with this email already exists
        const existing = await prisma.contact.findFirst({
          where: { email: contact.email, userId: ownerId },
        });

        if (existing) {
          console.log(`⏭️  Skipped: ${contact.name} (already exists)`);
          skipped++;
          continue;
        }

        // Create the contact
        await prisma.contact.create({
          data: {
            ...contact,
            userId: ownerId,
          },
        });

        console.log(`✅ Created: ${contact.name} (${contact.category})`);
        created++;
      } catch (error) {
        console.error(`❌ Error creating ${contact.name}:`, error.message);
      }
    }

    console.log('\n' + '─'.repeat(60));
    console.log(`📈 Summary:`);
    console.log(`   ✅ Created: ${created} contacts`);
    console.log(`   ⏭️  Skipped: ${skipped} contacts`);
    console.log(`   📊 Total now: ${existingCount + created} contacts`);
    console.log('─'.repeat(60) + '\n');

    // Show all contacts
    const allContacts = await prisma.contact.findMany({
      where: { userId: ownerId },
      orderBy: { name: 'asc' },
      select: {
        id: true,
        name: true,
        category: true,
        contactType: true,
        email: true,
        stars: true,
        reviews: true,
      },
    });

    console.log('📋 All Contacts:\n');
    allContacts.forEach((contact, index) => {
      console.log(
        `${index + 1}. ${contact.name} (${contact.contactType}) - ${contact.category} - ⭐ ${contact.stars} (${contact.reviews} reviews)`,
      );
      console.log(`   📧 ${contact.email}`);
      console.log('');
    });

    // Group by category
    const byCategory = await prisma.contact.groupBy({
      by: ['category'],
      where: { userId: ownerId },
      _count: true,
      orderBy: {
        _count: {
          category: 'desc',
        },
      },
    });

    console.log('📊 Contacts by Category:\n');
    byCategory.forEach(({ category, _count }) => {
      console.log(`   ${category}: ${_count}`);
    });

  } catch (error) {
    console.error('❌ Error seeding contacts:', error);
  } finally {
    await prisma.$disconnect();
  }
}

main();

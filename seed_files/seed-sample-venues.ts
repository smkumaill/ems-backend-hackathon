import { Prisma, PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const venueTypes = [
  'indoor',
  'outdoor',
  'hybrid',
  'ballroom',
  'garden',
  'rooftop',
  'industrial loft',
];

const cateringOptions = [
  'buffet',
  'plated',
  'cocktail',
  'family-style',
  'food-trucks',
  'tasting menu',
  'dessert stations',
];

const amenities = [
  'valetParking',
  'inHouseCatering',
  'onSiteCoordinator',
  'bridalSuite',
  'outdoorSpace',
  'waterfrontView',
  'petFriendly',
  'accessible',
];

const neighborhoods = [
  'Manhattan, NY',
  'Brooklyn, NY',
  'Queens, NY',
  'Bronx, NY',
  'Staten Island, NY',
  'Jersey City, NJ',
  'Hoboken, NJ',
  'Newark, NJ',
  'Yonkers, NY',
  'Long Island City, NY',
];

const descriptors = [
  'Grand',
  'Radiant',
  'Luminous',
  'Heritage',
  'Signature',
  'Crescent',
  'Opaline',
  'Skyline',
  'Serenity',
  'Aurora',
  'Summit',
  'Horizon',
  'Majestic',
  'Harbor',
  'Gilded',
  'Emerald',
  'Cobalt',
  'Ivory',
  'Sterling',
  'Marquis',
];

const venueNouns = [
  'Hall',
  'Terrace',
  'Pavilion',
  'Estate',
  'Atrium',
  'Gallery',
  'Manor',
  'Conservatory',
  'Loft',
  'Forum',
  'Sanctuary',
  'Plaza',
  'Harbor',
  'Oasis',
  'Garden',
  'Ballroom',
  'Lodge',
  'Grove',
  'House',
  'Courtyard',
];

function getRandomFrom<T>(list: T[]): T {
  return list[Math.floor(Math.random() * list.length)];
}

function getRandomSubset<T>(list: T[], min = 1, max = list.length): T[] {
  const count = Math.min(
    max,
    Math.max(min, Math.floor(Math.random() * max) + 1),
  );
  const shuffled = [...list].sort(() => Math.random() - 0.5);
  return Array.from(new Set(shuffled.slice(0, count)));
}

function generateVenueName(index: number): string {
  const descriptor = getRandomFrom(descriptors);
  const noun = getRandomFrom(venueNouns);
  return `${descriptor} ${noun} ${index + 1}`;
}

function generatePhoneNumber(index: number): string {
  const areaCode = 200 + (index % 700);
  const prefix = 300 + ((index * 7) % 600);
  const lineNumber = 1000 + ((index * 13) % 9000);
  return `+1 (555) ${areaCode}-${String(prefix).padStart(3, '0')}${String(lineNumber).slice(-4)}`;
}

function generateAmenities(): Record<string, boolean | number | string> {
  const subset = getRandomSubset(amenities, 3, amenities.length);
  const result: Record<string, boolean | number | string> = {};
  subset.forEach((item) => {
    if (item === 'outdoorSpace') {
      result[item] = Math.random() > 0.5;
    } else if (item === 'waterfrontView') {
      result[item] = Math.random() > 0.6;
    } else if (item === 'bridalSuite') {
      result[item] = Math.random() > 0.4;
    } else if (item === 'petFriendly') {
      result[item] = Math.random() > 0.7;
    } else if (item === 'accessible') {
      result[item] = true;
    } else {
      result[item] = Math.random() > 0.5;
    }
  });

  result.meetingRooms = 2 + Math.floor(Math.random() * 6);
  result.ceilings = `${24 + Math.floor(Math.random() * 10)}ft`;

  return result;
}

async function main() {
  const user = await prisma.user.findFirst({
    select: { id: true },
  });

  if (!user) {
    console.error('❌ No users found. Please create a user before seeding.');
    process.exit(1);
  }

  const venuesToCreate = 100;
  const today = new Date();

  console.log(`🌱 Creating ${venuesToCreate} sample venues for user ${user.id}`);

  for (let i = 0; i < venuesToCreate; i++) {
    const name = generateVenueName(i);
    const neighborhood = getRandomFrom(neighborhoods);
    const capacity = 80 + Math.floor(Math.random() * 920);
    const catering = getRandomSubset(cateringOptions, 2, 5);
    const venueType = getRandomFrom(venueTypes);
    const parking = Math.floor(capacity * (0.25 + Math.random() * 0.5));
    const hasStage = Math.random() > 0.45;
    const hasAv = Math.random() > 0.2;
    const pricePerPerson = 45 + Math.random() * 205;
    const availableDate = new Date(today);
    availableDate.setDate(today.getDate() + 20 + Math.floor(Math.random() * 180));
    const notes = `Ideal for ${venueType} events with ${hasStage ? 'stage' : 'flexible'} layout and ${hasAv ? 'full' : 'optional'} A/V support.`;

    await prisma.contact.create({
      data: {
        name,
        category: 'venue',
        contactType: 'vendor',
        email: `venue${i + 1}@samplevenues.io`,
        phone: generatePhoneNumber(i),
        address: `${150 + i} ${neighborhood}`,
        website: `https://www.${name.toLowerCase().replace(/\\s+/g, '-')}.com`,
        stars: Number((4 + Math.random()).toFixed(2)),
        reviews: 50 + Math.floor(Math.random() * 450),
        user: {
          connect: { id: user.id },
        },
        venueProfile: {
          create: {
            maxCapacity: capacity,
            cateringOptions: catering,
            venueType,
            parkingSpaces: parking,
            hasStage,
            hasAvEquipment: hasAv,
            pricePerPerson: new Prisma.Decimal(pricePerPerson.toFixed(2)),
            availableDate,
            notes,
            amenities: generateAmenities(),
          },
        },
      },
    });
  }

  console.log('✅ Completed creating sample venues with venue profiles.');
}

main()
  .catch((error) => {
    console.error('❌ Failed to seed venues:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

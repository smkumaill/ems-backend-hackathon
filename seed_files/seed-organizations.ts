import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const organizations = [
  { name: 'Tech Innovators Inc.', domain: 'techinnovators.com' },
  { name: 'Global Events Co.', domain: 'globalevents.com' },
  { name: 'Premier Venues LLC', domain: 'premiervenues.com' },
  { name: 'Elite Event Planning', domain: 'eliteeventplanning.com' },
  { name: 'Creative Gatherings', domain: 'creativegatherings.com' },
  { name: 'Corporate Solutions Group', domain: 'corpsolutions.com' },
  { name: 'Celebration Specialists', domain: 'celebrationspecialists.com' },
  { name: 'Modern Meetings Inc.', domain: 'modernmeetings.com' },
  { name: 'Conference Masters', domain: 'conferencemasters.com' },
  { name: 'Special Occasions Ltd.', domain: 'specialoccasions.com' },
];

async function main() {
  console.log('Starting to seed organizations...');

  for (const org of organizations) {
    const existing = await prisma.organization.findFirst({
      where: { name: org.name },
    });

    if (existing) {
      console.log(`⚠️  Organization "${org.name}" already exists, skipping...`);
      continue;
    }

    const created = await prisma.organization.create({
      data: org,
    });

    console.log(`✅ Created organization: ${created.name} (${created.domain})`);
  }

  console.log('\n📊 Summary:');
  const total = await prisma.organization.count();
  console.log(`Total organizations in database: ${total}`);

  const allOrgs = await prisma.organization.findMany({
    orderBy: { name: 'asc' },
  });

  console.log('\n📋 All Organizations:');
  allOrgs.forEach((org, index) => {
    console.log(`${index + 1}. ${org.name} - ${org.domain || 'No domain'}`);
  });
}

main()
  .catch((e) => {
    console.error('Error seeding organizations:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

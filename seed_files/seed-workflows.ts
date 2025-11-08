import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const predefinedWorkflows = [
  {
    name: 'Venue Scouting',
    description: 'Process for finding and booking the perfect venue for your event',
    category: 'venue-scouting',
    isActive: true,
    stages: [
      {
        name: 'Communication initiated',
        description: 'Initial contact with venues to gather information and availability',
        order: 1,
      },
      {
        name: 'Negotiating with multiple vendors',
        description: 'Comparing options and negotiating terms with multiple venues',
        order: 2,
      },
      {
        name: 'Booked',
        description: 'Venue confirmed and booking secured',
        order: 3,
      },
    ],
  },
  {
    name: 'Catering Services',
    description: 'Workflow for selecting and booking catering services',
    category: 'catering',
    isActive: true,
    stages: [
      {
        name: 'Initial inquiry',
        description: 'Contact caterers for menu options and pricing',
        order: 1,
      },
      {
        name: 'Tasting scheduled',
        description: 'Schedule and conduct food tastings',
        order: 2,
      },
      {
        name: 'Menu finalization',
        description: 'Finalize menu selections and dietary requirements',
        order: 3,
      },
      {
        name: 'Contract signed',
        description: 'Catering contract signed and deposit paid',
        order: 4,
      },
    ],
  },
  {
    name: 'Entertainment Booking',
    description: 'Process for booking entertainment and performers',
    category: 'entertainment',
    isActive: true,
    stages: [
      {
        name: 'Research and outreach',
        description: 'Research entertainment options and make initial contact',
        order: 1,
      },
      {
        name: 'Reviewing proposals',
        description: 'Review performance packages and pricing',
        order: 2,
      },
      {
        name: 'Contract negotiation',
        description: 'Negotiate terms, timeline, and technical requirements',
        order: 3,
      },
      {
        name: 'Confirmed',
        description: 'Entertainment booked and confirmed',
        order: 4,
      },
    ],
  },
  {
    name: 'Vendor Management',
    description: 'General vendor coordination and management workflow',
    category: 'vendor-management',
    isActive: true,
    stages: [
      {
        name: 'Vendor sourcing',
        description: 'Identify and research potential vendors',
        order: 1,
      },
      {
        name: 'Quote collection',
        description: 'Collect and compare vendor quotes',
        order: 2,
      },
      {
        name: 'Selection',
        description: 'Select preferred vendor',
        order: 3,
      },
      {
        name: 'Contract execution',
        description: 'Execute contract and make deposit',
        order: 4,
      },
      {
        name: 'Delivery coordination',
        description: 'Coordinate delivery and setup logistics',
        order: 5,
      },
    ],
  },
  {
    name: 'Guest Invitation',
    description: 'Workflow for managing guest invitations and RSVPs',
    category: 'guest-management',
    isActive: true,
    stages: [
      {
        name: 'Guest list creation',
        description: 'Compile and finalize guest list',
        order: 1,
      },
      {
        name: 'Invitations sent',
        description: 'Send invitations to all guests',
        order: 2,
      },
      {
        name: 'RSVP tracking',
        description: 'Track and follow up on RSVPs',
        order: 3,
      },
      {
        name: 'Final headcount',
        description: 'Confirm final attendee count',
        order: 4,
      },
    ],
  },
];

async function main() {
  console.log('🌱 Starting to seed predefined workflows...\n');

  for (const workflowData of predefinedWorkflows) {
    try {
      const { stages, ...workflow } = workflowData;

      // Check if workflow already exists
      const existing = await prisma.workflow.findFirst({
        where: { name: workflow.name },
      });

      if (existing) {
        console.log(`⚠️  Workflow "${workflow.name}" already exists, skipping...`);
        continue;
      }

      // Create workflow with stages
      const created = await prisma.workflow.create({
        data: {
          ...workflow,
          stages: {
            create: stages,
          },
        },
        include: {
          stages: {
            orderBy: { order: 'asc' },
          },
        },
      });

      console.log(`✅ Created workflow: ${created.name}`);
      console.log(`   Category: ${created.category}`);
      console.log(`   Stages: ${created.stages.length}`);
      created.stages.forEach((stage, index) => {
        console.log(`   ${index + 1}. ${stage.name}`);
      });
      console.log('');
    } catch (error) {
      console.error(`❌ Error creating workflow "${workflowData.name}":`, error);
    }
  }

  console.log('\n📊 Summary:');
  const total = await prisma.workflow.count();
  console.log(`Total workflows in database: ${total}`);

  const allWorkflows = await prisma.workflow.findMany({
    include: {
      stages: {
        orderBy: { order: 'asc' },
      },
    },
    orderBy: { name: 'asc' },
  });

  console.log('\n📋 All Workflows:');
  allWorkflows.forEach((workflow, index) => {
    console.log(`\n${index + 1}. ${workflow.name} (${workflow.category})`);
    console.log(`   Active: ${workflow.isActive ? 'Yes' : 'No'}`);
    console.log(`   Stages: ${workflow.stages.length}`);
    workflow.stages.forEach((stage) => {
      console.log(`     ${stage.order}. ${stage.name}`);
    });
  });
}

main()
  .catch((e) => {
    console.error('Error seeding workflows:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

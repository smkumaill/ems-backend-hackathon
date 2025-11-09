import { ContactsService } from '../src/contacts/contacts.service';
import { PrismaService } from '../src/prisma/prisma.service';
import { Prisma } from '@prisma/client';

interface CreatedEntities {
  organizationId: string;
  userId: string;
  eventId: string;
  workflowId: string;
  taskId: string;
  contactIds: string[];
}

const divider = () => console.log('─'.repeat(80));

async function main() {
  const prisma = new PrismaService();
  const contactsService = new ContactsService(prisma);

  const suffix = Date.now();

  const created: Partial<CreatedEntities> = {};

  try {
    const organization = await prisma.organization.create({
      data: {
        name: `Workflow Test Org ${suffix}`,
        domain: `workflow-test-${suffix}.example.com`,
      },
    });
    created.organizationId = organization.id;

    const user = await prisma.user.create({
      data: {
        email: `workflow-test-${suffix}@example.com`,
        name: 'Workflow Test User',
        organizationId: organization.id,
      },
    });
    created.userId = user.id;

    const event = await prisma.event.create({
      data: {
        name: 'Spring Gala',
        eventDate: new Date('2025-03-15T18:00:00.000Z'),
        city: 'Austin',
        attendeeCount: 180,
      },
    });
    created.eventId = event.id;

    await prisma.eventUser.create({
      data: {
        eventId: event.id,
        userId: user.id,
        role: 'owner',
      },
    });

    const workflow = await prisma.workflow.create({
      data: {
        name: `Venue Scouting ${suffix}`,
        category: 'venue-scouting',
        description: 'Test workflow for venue recommendations',
        stages: {
          create: [
            { name: 'Shortlist', order: 1 },
            { name: 'Outreach', order: 2 },
          ],
        },
        customFields: {
          create: [
            {
              fieldName: 'seatingCapacity',
              fieldLabel: 'Seating Capacity',
              fieldType: 'number',
              order: 1,
            },
            {
              fieldName: 'cateringOptions',
              fieldLabel: 'Catering Options',
              fieldType: 'multiselect',
              order: 2,
            },
            {
              fieldName: 'venueType',
              fieldLabel: 'Venue Type',
              fieldType: 'select',
              order: 3,
            },
            {
              fieldName: 'hasStage',
              fieldLabel: 'Stage Required',
              fieldType: 'boolean',
              order: 4,
            },
            {
              fieldName: 'pricePerPerson',
              fieldLabel: 'Price Per Person',
              fieldType: 'number',
              order: 5,
            },
            {
              fieldName: 'availableDate',
              fieldLabel: 'Available Date',
              fieldType: 'date',
              order: 6,
            },
          ],
        },
      },
      include: {
        stages: true,
      },
    });
    created.workflowId = workflow.id;

    const task = await prisma.task.create({
      data: {
        name: 'Source Ballroom Venues',
        type: 'venue_scouting',
        eventId: event.id,
        workflowId: workflow.id,
        currentStageId: workflow.stages[0]?.id ?? null,
        workflowStatus: 'in_progress',
        budget: '15000',
        foodCateringPreferences: 'vegan, gluten-free',
        additionalDetails: 'Need a modern ballroom downtown with great AV.',
      },
    });
    created.taskId = task.id;

    await prisma.taskFieldValue.createMany({
      data: [
        { taskId: task.id, fieldName: 'seatingCapacity', value: '200' },
        {
          taskId: task.id,
          fieldName: 'cateringOptions',
          value: JSON.stringify(['vegan', 'gluten-free']),
        },
        { taskId: task.id, fieldName: 'venueType', value: 'Ballroom' },
        { taskId: task.id, fieldName: 'hasStage', value: 'true' },
        { taskId: task.id, fieldName: 'pricePerPerson', value: '90' },
        { taskId: task.id, fieldName: 'availableDate', value: '2025-03-15' },
      ],
    });

    const contacts = await Promise.all([
      prisma.contact.create({
        data: {
          userId: user.id,
          name: 'Grand Lakes Ballroom',
          category: 'Venue',
          contactType: 'vendor',
          address: '123 Lake Ave, Austin, TX',
          email: 'hello@grandlakes.test',
          phone: '555-0001',
          stars: 4.9,
          reviews: 142,
          venueProfile: {
            create: {
              maxCapacity: 320,
              cateringOptions: ['vegan', 'gluten-free', 'kosher'],
              venueType: 'Ballroom',
              parkingSpaces: 150,
              hasStage: true,
              hasAvEquipment: true,
              pricePerPerson: new Prisma.Decimal(85),
              availableDate: new Date('2025-03-15T00:00:00.000Z'),
              notes: 'Includes premium lighting and in-house catering.',
            },
          },
        },
        include: { venueProfile: true },
      }),
      prisma.contact.create({
        data: {
          userId: user.id,
          name: 'Urban Loft Events',
          category: 'Venue',
          contactType: 'vendor',
          address: '500 Market St, Austin, TX',
          email: 'contact@urbanloft.test',
          phone: '555-0002',
          stars: 4.6,
          reviews: 98,
          venueProfile: {
            create: {
              maxCapacity: 180,
              cateringOptions: ['vegan', 'vegetarian'],
              venueType: 'Loft',
              parkingSpaces: 40,
              hasStage: false,
              hasAvEquipment: true,
              pricePerPerson: new Prisma.Decimal(75),
              availableDate: new Date('2025-03-16T00:00:00.000Z'),
              notes: 'Trendy downtown loft with skyline views.',
            },
          },
        },
        include: { venueProfile: true },
      }),
      prisma.contact.create({
        data: {
          userId: user.id,
          name: 'Budget Community Hall',
          category: 'Venue',
          contactType: 'vendor',
          address: '42 Oak Rd, Austin, TX',
          email: 'events@communityhall.test',
          phone: '555-0003',
          stars: 4.0,
          reviews: 35,
          venueProfile: {
            create: {
              maxCapacity: 220,
              cateringOptions: ['buffet'],
              venueType: 'Community Hall',
              parkingSpaces: 80,
              hasStage: true,
              hasAvEquipment: false,
              pricePerPerson: new Prisma.Decimal(55),
              availableDate: new Date('2025-03-20T00:00:00.000Z'),
              notes: 'Large open space with flexible layout.',
            },
          },
        },
        include: { venueProfile: true },
      }),
    ]);
    created.contactIds = contacts.map((contact) => contact.id);

    divider();
    console.log('Contact search without workflow context (matchScore expected to be null)');
    const plainResults = await contactsService.search(user.id, 'venue', undefined);
    logResults(plainResults);

    divider();
    console.log('Contact search with workflow context (should include matchScore and reasons)');
    const scoredResults = await contactsService.search(user.id, 'venue', task.id);
    logResults(scoredResults);

    divider();
    console.log('Top recommendation details:');
    if (scoredResults.length > 0) {
      const top = scoredResults[0];
      console.log(
        `${top.name} → matchScore ${top.matchScore?.toFixed(3)} | reasons: ${top.matchReasons.join(', ')}`,
      );
    } else {
      console.log('No contacts returned.');
    }
  } catch (error) {
    console.error('❌ Test run failed:', error);
  } finally {
    await cleanup(prisma, created);
    await prisma.$disconnect();
  }
}

function logResults(contacts: Array<{ name: string; matchScore: number | null; matchReasons: string[] }>) {
  contacts.forEach((contact, index) => {
    const score = contact.matchScore ?? undefined;
    console.log(
      `${index + 1}. ${contact.name}${score !== undefined ? ` — matchScore: ${score.toFixed(3)}` : ''}`,
    );
    if (contact.matchReasons.length > 0) {
      contact.matchReasons.forEach((reason) => console.log(`   • ${reason}`));
    }
  });
}

async function cleanup(prisma: PrismaService, created: Partial<CreatedEntities>) {
  try {
    if (created.taskId) {
      await prisma.taskFieldValue.deleteMany({ where: { taskId: created.taskId } });
      await prisma.task.delete({ where: { id: created.taskId } });
    }

    if (created.workflowId) {
      await prisma.workflow.delete({ where: { id: created.workflowId } });
    }

    if (created.eventId) {
      await prisma.eventUser.deleteMany({ where: { eventId: created.eventId } });
      await prisma.event.delete({ where: { id: created.eventId } });
    }

    if (created.contactIds && created.contactIds.length > 0) {
      await prisma.contact.deleteMany({ where: { id: { in: created.contactIds } } });
    }

    if (created.userId) {
      await prisma.user.delete({ where: { id: created.userId } });
    }

    if (created.organizationId) {
      await prisma.organization.delete({ where: { id: created.organizationId } });
    }
  } catch (error) {
    console.error('⚠️  Cleanup encountered an issue:', error);
  }
}

main().catch((error) => {
  console.error('❌ Unexpected error:', error);
  process.exitCode = 1;
});
